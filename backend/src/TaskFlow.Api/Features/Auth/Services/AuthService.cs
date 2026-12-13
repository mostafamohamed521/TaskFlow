using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Users;
using TaskFlow.Api.Features.Workspaces;
using TaskFlow.Api.Infrastructure.Email;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Infrastructure.Security;

namespace TaskFlow.Api.Features.Auth;

// Expected sign-in failures (wrong password, unconfirmed e-mail...) are thrown on purpose and turned into
// 401/403 responses by the exception middleware. This keeps the Visual Studio debugger from pausing on them.
[System.Diagnostics.DebuggerNonUserCode]
public sealed class AuthService(
    UserManager<ApplicationUser> userManager,
    SignInManager<ApplicationUser> signInManager,
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IEmailService email,
    LinkBuilder links,
    IAntiforgery antiforgery,
    IHttpContextAccessor httpContextAccessor,
    IDataProtectionProvider dataProtection,
    ICaptchaVerifier captchaVerifier,
    IStepUpAuthService stepUp,
    ISecurityAuditService audit,
    TimeProvider clock,
    IOptions<SecuritySettings> securityOptions,
    IOptions<GoogleAuthSettings> googleOptions,
    ILogger<AuthService> logger) : IAuthService
{
    public const string CsrfHeaderName = "X-XSRF-TOKEN";
    public const string SessionClaimType = "tf_sid";
    public const string RememberDeviceCookieName = "TaskFlow.RememberDevice";

    private HttpContext Http => httpContextAccessor.HttpContext ?? throw new InvalidOperationException("No HTTP context.");
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task RegisterAsync(RegisterRequest request, CancellationToken ct)
    {
        var emailAddress = request.Email.Trim();
        var existing = await userManager.FindByEmailAsync(emailAddress);
        if (existing is not null)
        {
            if (existing.IsDeleted) return;
            // Anti-enumeration: same response as a fresh registration. Tell the real owner instead.
            if (!existing.EmailConfirmed)
            {
                await SendConfirmationAsync(existing, ct);
                return;
            }
            var resetToken = Encode(await userManager.GeneratePasswordResetTokenAsync(existing));
            await email.SendAsync(EmailTemplates.ResetPassword(existing.Email!, links.ResetPassword(existing.Email!, resetToken)), ct);
            logger.LogInformation("Registration attempted for an existing account {Email}", TextNormalizer.MaskEmail(emailAddress));
            return;
        }

        var user = new ApplicationUser
        {
            Id = Guid.CreateVersion7(),
            UserName = emailAddress,
            Email = emailAddress,
            FullName = request.FullName.Trim(),
            CreatedAt = Now
        };

        var result = await userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded) throw ToValidation(result, "password");

        await UserPreferenceStore.GetOrCreateAsync(db, user.Id, ct);
        await SendConfirmationAsync(user, ct);
        await audit.RecordAsync("auth.register", "Success", actorUserId: user.Id, email: emailAddress, ct: ct);
        logger.LogInformation("User {UserId} registered", user.Id);
    }

    public async Task VerifyEmailAsync(VerifyEmailRequest request, CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(request.UserId.ToString())
                   ?? throw new ValidationAppException("token", "The confirmation link is invalid or has expired.");
        if (user.IsDeleted) throw new ValidationAppException("token", "The confirmation link is invalid or has expired.");
        if (user.EmailConfirmed) return;

        var decoded = Decode(request.Token) ?? throw new ValidationAppException("token", "The confirmation link is invalid or has expired.");
        var result = await userManager.ConfirmEmailAsync(user, decoded);
        if (!result.Succeeded) throw new ValidationAppException("token", "The confirmation link is invalid or has expired.");

        await email.SendAsync(EmailTemplates.Welcome(user.Email!, user.FullName, links.AppHome()), ct);
        await audit.RecordAsync("auth.email.verified", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
    }

    public async Task ResendVerificationAsync(string emailAddress, CancellationToken ct)
    {
        var user = await userManager.FindByEmailAsync(emailAddress.Trim());
        if (user is { EmailConfirmed: false, IsDeleted: false }) await SendConfirmationAsync(user, ct);
        // Always the same response (anti-enumeration).
    }

    public async Task<LoginResultDto> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        const string generic = "Invalid e-mail or password.";
        var emailAddress = request.Email.Trim();
        var user = await userManager.FindByEmailAsync(emailAddress);
        if (user is null || user.IsDeleted)
        {
            await audit.RecordAsync("auth.login.failed", "Failure", email: emailAddress, details: new { reason = "unknown_account" }, ct: ct);
            throw new UnauthorizedAppException(generic, "invalid_credentials");
        }

        var sec = securityOptions.Value;
        if (sec.Captcha.Enabled && user.AccessFailedCount >= sec.Captcha.FailedAttemptsThreshold)
        {
            var remoteIp = Http.Connection.RemoteIpAddress?.ToString();
            if (!await captchaVerifier.VerifyAsync(request.CaptchaToken, remoteIp, ct))
            {
                await audit.RecordAsync("auth.login.blocked", "Blocked", actorUserId: user.Id, email: user.Email, details: new { reason = "captcha_required" }, ct: ct);
                throw new ForbiddenException("Please complete the security challenge and try again.", "captcha_required");
            }
        }

        if (sec.ProgressiveDelayEnabled && user.AccessFailedCount >= 2)
        {
            var delayMs = Math.Min(user.AccessFailedCount * 150, 1200);
            await Task.Delay(delayMs, ct);
        }

        var check = await signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        if (check.IsLockedOut)
        {
            await audit.RecordAsync("auth.lockout", "Blocked", actorUserId: user.Id, email: user.Email, ct: ct);
            await email.SendAsync(EmailTemplates.SecurityAlertLockout(
                user.Email!, user.FullName, Now, ClientContextHelper.GetIpPrefix(Http), links.ResetPasswordPage()), ct);
            throw new UnauthorizedAppException("The account is temporarily locked because of repeated failed sign-in attempts. Try again later.", "account_locked");
        }
        if (check.IsNotAllowed)
        {
            if (await userManager.CheckPasswordAsync(user, request.Password))
                throw new ForbiddenException("Please confirm your e-mail address before signing in.", "email_not_confirmed");
            await audit.RecordAsync("auth.login.failed", "Failure", actorUserId: user.Id, email: user.Email, ct: ct);
            throw new UnauthorizedAppException(generic, "invalid_credentials");
        }
        if (!check.Succeeded)
        {
            await audit.RecordAsync("auth.login.failed", "Failure", actorUserId: user.Id, email: user.Email, ct: ct);
            throw new UnauthorizedAppException(generic, "invalid_credentials");
        }

        if (user.TwoFactorEnabled && !HasValidRememberDeviceCookie(user.Id))
        {
            var challenge = CreateTwoFactorChallenge(user.Id, request.RememberMe);
            var csrf = antiforgery.GetAndStoreTokens(Http);
            return new LoginResultDto(null, csrf.RequestToken!, RequiresTwoFactor: true, TwoFactorToken: challenge);
        }

        return await CompleteSignInAsync(user, request.RememberMe, ct);
    }

    public async Task<LoginResultDto> VerifyTwoFactorAsync(VerifyTwoFactorRequest request, CancellationToken ct)
    {
        if (!TryReadTwoFactorChallenge(request.TwoFactorToken, out var userId, out var rememberMe))
            throw new UnauthorizedAppException("The two-factor verification session has expired. Please sign in again.", "two_factor_expired");

        var user = await userManager.FindByIdAsync(userId.ToString())
                   ?? throw new UnauthorizedAppException("Invalid verification session.", "two_factor_expired");
        if (user.IsDeleted || !user.TwoFactorEnabled)
            throw new UnauthorizedAppException("Invalid verification session.", "two_factor_expired");

        if (await userManager.IsLockedOutAsync(user))
            throw new UnauthorizedAppException("The account is temporarily locked. Try again later.", "account_locked");

        bool valid;
        if (request.IsRecoveryCode)
        {
            var redeem = await userManager.RedeemTwoFactorRecoveryCodeAsync(user, request.Code.Trim());
            valid = redeem.Succeeded;
            if (valid)
                await audit.RecordAsync("auth.2fa.recovery_used", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
        }
        else
        {
            var key = await userManager.GetAuthenticatorKeyAsync(user);
            valid = TotpHelper.VerifyCode(key, request.Code);
        }

        if (!valid)
        {
            await userManager.AccessFailedAsync(user);
            await audit.RecordAsync("auth.2fa.failed", "Failure", actorUserId: user.Id, email: user.Email, ct: ct);
            throw new ValidationAppException("code", request.IsRecoveryCode ? "Invalid recovery code." : "Invalid verification code.");
        }

        await userManager.ResetAccessFailedCountAsync(user);
        if (request.RememberDevice) SetRememberDeviceCookie(user.Id);
        return await CompleteSignInAsync(user, rememberMe, ct);
    }

    public async Task LogoutAsync()
    {
        if (TryGetCurrentSessionId(out var sid))
        {
            await db.UserSessions.Where(s => s.Id == sid && !s.IsRevoked)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.IsRevoked, true).SetProperty(x => x.RevokedAt, Now));
        }
        await signInManager.SignOutAsync();
    }

    public async Task SignOutEverywhereAsync(CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(currentUser.UserId.ToString()) ?? throw new UnauthorizedAppException();
        var now = Now;
        await db.UserSessions.Where(s => s.UserId == user.Id && !s.IsRevoked)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.IsRevoked, true).SetProperty(x => x.RevokedAt, now), ct);
        await userManager.UpdateSecurityStampAsync(user);
        Http.Response.Cookies.Delete(RememberDeviceCookieName);
        await signInManager.SignOutAsync();
        await audit.RecordAsync("auth.sign_out_everywhere", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
    }

    public async Task<SessionDto> GetSessionAsync(CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct)
                   ?? throw new UnauthorizedAppException();
        var now = Now;
        var workspaceCount = await db.WorkspaceMembers.CountAsync(m => m.UserId == userId, ct);
        var normalized = user.NormalizedEmail ?? string.Empty;
        var pending = await db.WorkspaceInvitations.CountAsync(i =>
            i.EmailNormalized == normalized && i.Status == InvitationStatus.Pending && i.ExpiresAt > now, ct);
        var isClient = await db.ClientUsers.AnyAsync(c => c.UserId == userId, ct);
        var needs2faSetup = !user.TwoFactorEnabled && await IsWorkspace2faEnforcedAsync(userId, ct);
        return new SessionDto(ToDto(user), workspaceCount, pending, isClient, workspaceCount == 0 && !isClient,
            user.TwoFactorEnabled, needs2faSetup);
    }

    public async Task ForgotPasswordAsync(string emailAddress, CancellationToken ct)
    {
        var user = await userManager.FindByEmailAsync(emailAddress.Trim());
        if (user is null || user.IsDeleted || !user.EmailConfirmed) return; // generic response either way
        var token = Encode(await userManager.GeneratePasswordResetTokenAsync(user));
        await email.SendAsync(EmailTemplates.ResetPassword(user.Email!, links.ResetPassword(user.Email!, token)), ct);
        await audit.RecordAsync("auth.password.reset_requested", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
    }

    public async Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken ct)
    {
        const string invalid = "The reset link is invalid or has expired.";
        var user = await userManager.FindByEmailAsync(request.Email.Trim()) ?? throw new ValidationAppException("token", invalid);
        if (user.IsDeleted) throw new ValidationAppException("token", invalid);
        var decoded = Decode(request.Token) ?? throw new ValidationAppException("token", invalid);
        var result = await userManager.ResetPasswordAsync(user, decoded, request.NewPassword);
        if (!result.Succeeded)
        {
            if (result.Errors.Any(e => e.Code == "InvalidToken")) throw new ValidationAppException("token", invalid);
            throw ToValidation(result, "newPassword");
        }
        await userManager.ResetAccessFailedCountAsync(user);
        await userManager.UpdateSecurityStampAsync(user);
        await db.UserSessions.Where(s => s.UserId == user.Id && !s.IsRevoked)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.IsRevoked, true).SetProperty(x => x.RevokedAt, Now), ct);
        await email.SendAsync(EmailTemplates.SecurityAlertPasswordChanged(user.Email!, user.FullName, Now, links.SecuritySettings()), ct);
        await audit.RecordAsync("auth.password.reset", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
    }

    public async Task ChangePasswordAsync(ChangePasswordRequest request, CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(currentUser.UserId.ToString()) ?? throw new UnauthorizedAppException();
        if (user.TwoFactorEnabled && !string.IsNullOrWhiteSpace(request.TwoFactorCode))
        {
            await stepUp.VerifyAsync(user, null, request.TwoFactorCode, ct);
        }

        var result = await userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            if (result.Errors.Any(e => e.Code == "PasswordMismatch"))
                throw new ValidationAppException("currentPassword", "The current password is incorrect.");
            throw ToValidation(result, "newPassword");
        }

        TryGetCurrentSessionId(out var currentSid);
        var now = Now;
        await db.UserSessions.Where(s => s.UserId == user.Id && !s.IsRevoked && s.Id != currentSid)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.IsRevoked, true).SetProperty(x => x.RevokedAt, now), ct);
        await RefreshCurrentSignInAsync(user, currentSid);
        await email.SendAsync(EmailTemplates.SecurityAlertPasswordChanged(user.Email!, user.FullName, now, links.SecuritySettings()), ct);
        await audit.RecordAsync("auth.password.changed", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
    }

    public async Task ConfirmEmailChangeAsync(ConfirmEmailChangeRequest request, CancellationToken ct)
    {
        const string invalid = "The confirmation link is invalid or has expired.";
        var user = await userManager.FindByIdAsync(request.UserId.ToString()) ?? throw new ValidationAppException("token", invalid);
        if (user.IsDeleted) throw new ValidationAppException("token", invalid);
        var decoded = Decode(request.Token) ?? throw new ValidationAppException("token", invalid);
        var oldEmail = user.Email;
        var newEmail = request.NewEmail.Trim();
        var result = await userManager.ChangeEmailAsync(user, newEmail, decoded);
        if (!result.Succeeded)
        {
            if (result.Errors.Any(e => e.Code is "DuplicateEmail" or "DuplicateUserName"))
                throw new ConflictException("That e-mail address is already in use.", "email_in_use");
            throw new ValidationAppException("token", invalid);
        }
        var nameResult = await userManager.SetUserNameAsync(user, newEmail);
        if (!nameResult.Succeeded) throw ToValidation(nameResult, "newEmail");

        await userManager.UpdateSecurityStampAsync(user);
        TryGetCurrentSessionId(out var currentSid);
        var now = Now;
        await db.UserSessions.Where(s => s.UserId == user.Id && !s.IsRevoked && s.Id != currentSid)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.IsRevoked, true).SetProperty(x => x.RevokedAt, now), ct);
        await audit.RecordAsync("auth.email.changed", "Success", actorUserId: user.Id, email: newEmail, details: new { oldEmailMasked = TextNormalizer.MaskEmail(oldEmail) }, ct: ct);
    }

    public async Task<TwoFactorStatusDto> GetTwoFactorStatusAsync(CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(currentUser.UserId.ToString()) ?? throw new UnauthorizedAppException();
        var remaining = user.TwoFactorEnabled ? await userManager.CountRecoveryCodesAsync(user) : 0;
        var enforced = await IsWorkspace2faEnforcedAsync(user.Id, ct);
        return new TwoFactorStatusDto(user.TwoFactorEnabled, remaining, enforced);
    }

    public async Task<TwoFactorSetupDto> BeginTwoFactorSetupAsync(CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(currentUser.UserId.ToString()) ?? throw new UnauthorizedAppException();
        var key = await userManager.GetAuthenticatorKeyAsync(user);
        if (string.IsNullOrWhiteSpace(key) || !user.TwoFactorEnabled)
        {
            await userManager.ResetAuthenticatorKeyAsync(user);
            key = await userManager.GetAuthenticatorKeyAsync(user)
                  ?? throw new InvalidOperationException("Failed to generate authenticator key.");
        }
        return new TwoFactorSetupDto(key, TotpHelper.BuildOtpAuthUri(user.Email!, key));
    }

    public async Task<RecoveryCodesDto> EnableTwoFactorAsync(EnableTwoFactorRequest request, CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(currentUser.UserId.ToString()) ?? throw new UnauthorizedAppException();
        var key = await userManager.GetAuthenticatorKeyAsync(user);
        if (string.IsNullOrWhiteSpace(key))
            throw new ValidationAppException("code", "Start two-factor setup before enabling it.");
        if (!TotpHelper.VerifyCode(key, request.Code))
            throw new ValidationAppException("code", "The verification code is invalid.");

        await userManager.SetTwoFactorEnabledAsync(user, true);
        await userManager.UpdateSecurityStampAsync(user);
        var codes = (await userManager.GenerateNewTwoFactorRecoveryCodesAsync(user, 10))?.ToArray() ?? [];

        TryGetCurrentSessionId(out var currentSid);
        await RefreshCurrentSignInAsync(user, currentSid);
        await email.SendAsync(EmailTemplates.SecurityAlertTwoFactorChanged(user.Email!, user.FullName, true, Now, links.SecuritySettings()), ct);
        await audit.RecordAsync("auth.2fa.enabled", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
        return new RecoveryCodesDto(codes);
    }

    public async Task DisableTwoFactorAsync(StepUpRequest request, CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(currentUser.UserId.ToString()) ?? throw new UnauthorizedAppException();
        await stepUp.VerifyAsync(user, request.CurrentPassword, request.TwoFactorCode, ct);

        if (await IsWorkspace2faEnforcedAsync(user.Id, ct))
            throw new BusinessRuleException("Two-factor authentication is required by a workspace you administer.", "two_factor_required_by_workspace");

        await userManager.SetTwoFactorEnabledAsync(user, false);
        await userManager.ResetAuthenticatorKeyAsync(user);
        await userManager.UpdateSecurityStampAsync(user);

        TryGetCurrentSessionId(out var currentSid);
        await RefreshCurrentSignInAsync(user, currentSid);
        await email.SendAsync(EmailTemplates.SecurityAlertTwoFactorChanged(user.Email!, user.FullName, false, Now, links.SecuritySettings()), ct);
        await audit.RecordAsync("auth.2fa.disabled", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
    }

    public async Task<RecoveryCodesDto> RegenerateRecoveryCodesAsync(StepUpRequest request, CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(currentUser.UserId.ToString()) ?? throw new UnauthorizedAppException();
        await stepUp.VerifyAsync(user, request.CurrentPassword, request.TwoFactorCode, ct);
        if (!user.TwoFactorEnabled)
            throw new BusinessRuleException("Enable two-factor authentication before generating recovery codes.", "two_factor_not_enabled");

        var codes = (await userManager.GenerateNewTwoFactorRecoveryCodesAsync(user, 10))?.ToArray() ?? [];
        await audit.RecordAsync("auth.2fa.recovery_regenerated", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
        return new RecoveryCodesDto(codes);
    }

    public async Task VerifyStepUpAsync(StepUpRequest request, CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(currentUser.UserId.ToString()) ?? throw new UnauthorizedAppException();
        await stepUp.VerifyAsync(user, request.CurrentPassword, request.TwoFactorCode, ct);
    }

    public async Task<IReadOnlyList<UserSessionDto>> ListSessionsAsync(CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var now = Now;
        TryGetCurrentSessionId(out var currentSid);
        return await db.UserSessions.AsNoTracking()
            .Where(s => s.UserId == userId && !s.IsRevoked && s.ExpiresAt > now)
            .OrderByDescending(s => s.LastSeenAt)
            .Select(s => new UserSessionDto(s.Id, s.UserAgent, s.IpPrefix, s.CreatedAt, s.LastSeenAt, s.ExpiresAt, s.Id == currentSid))
            .ToListAsync(ct);
    }

    public async Task RevokeSessionAsync(Guid sessionId, CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var now = Now;
        var updated = await db.UserSessions
            .Where(s => s.Id == sessionId && s.UserId == userId && !s.IsRevoked)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.IsRevoked, true).SetProperty(x => x.RevokedAt, now), ct);
        if (updated == 0) throw new NotFoundException("Session");
        await audit.RecordAsync("auth.session.revoked", "Success", actorUserId: userId, details: new { sessionId }, ct: ct);
    }

    public ExternalProvidersDto GetExternalProviders()
    {
        var g = googleOptions.Value;
        return new ExternalProvidersDto(g.Enabled && !string.IsNullOrWhiteSpace(g.ClientId) && !string.IsNullOrWhiteSpace(g.ClientSecret));
    }

    public async Task<LoginResultDto> CompleteExternalLoginAsync(string emailAddress, string fullName, string provider, string providerKey, CancellationToken ct)
    {
        var user = await userManager.FindByLoginAsync(provider, providerKey);
        if (user is null)
        {
            if (currentUser.IsAuthenticated)
            {
                user = await userManager.FindByIdAsync(currentUser.UserId.ToString()) ?? throw new UnauthorizedAppException();
                var add = await userManager.AddLoginAsync(user, new UserLoginInfo(provider, providerKey, provider));
                if (!add.Succeeded) throw ToValidation(add, "external");
            }
            else
            {
                var existingByEmail = await userManager.FindByEmailAsync(emailAddress);
                if (existingByEmail is not null)
                    throw new ConflictException("An account with this e-mail already exists. Sign in with your password and link Google in security settings.", "external_link_required");

                user = new ApplicationUser
                {
                    Id = Guid.CreateVersion7(),
                    UserName = emailAddress,
                    Email = emailAddress,
                    EmailConfirmed = true,
                    FullName = string.IsNullOrWhiteSpace(fullName) ? emailAddress.Split('@')[0] : fullName.Trim(),
                    CreatedAt = Now
                };
                var create = await userManager.CreateAsync(user);
                if (!create.Succeeded) throw ToValidation(create, "email");
                await UserPreferenceStore.GetOrCreateAsync(db, user.Id, ct);
                await userManager.AddLoginAsync(user, new UserLoginInfo(provider, providerKey, provider));
            }
        }

        if (user.IsDeleted) throw new UnauthorizedAppException("Account is unavailable.", "invalid_credentials");
        return await CompleteSignInAsync(user, rememberMe: false, ct);
    }

    public CsrfTokenDto IssueCsrfToken()
    {
        var tokens = antiforgery.GetAndStoreTokens(Http);
        return new CsrfTokenDto(tokens.RequestToken!, CsrfHeaderName);
    }

    // ------------------------------------------------------------------ internals

    private async Task<LoginResultDto> CompleteSignInAsync(ApplicationUser user, bool rememberMe, CancellationToken ct)
    {
        var now = Now;
        var sec = securityOptions.Value;
        var ipPrefix = ClientContextHelper.GetIpPrefix(Http);
        var userAgent = ClientContextHelper.GetUserAgentSummary(Http);

        var hasPriorSessions = await db.UserSessions.AsNoTracking().AnyAsync(s => s.UserId == user.Id, ct);
        var knownDevice = hasPriorSessions && await db.UserSessions.AsNoTracking()
            .AnyAsync(s => s.UserId == user.Id && s.IpPrefix == ipPrefix && s.UserAgent == userAgent, ct);

        if (hasPriorSessions && !knownDevice)
        {
            await email.SendAsync(EmailTemplates.SecurityAlertNewDevice(
                user.Email!, user.FullName, now, userAgent, ipPrefix, links.SecuritySettings()), ct);
        }

        var expiresAt = rememberMe
            ? now.AddDays(Math.Min(sec.RememberMeDays, sec.SessionAbsoluteMaxDays))
            : now.AddHours(sec.SessionHours);

        var session = new UserSession
        {
            Id = Guid.CreateVersion7(),
            UserId = user.Id,
            UserAgent = userAgent,
            IpPrefix = ipPrefix,
            CreatedAt = now,
            LastSeenAt = now,
            ExpiresAt = expiresAt
        };
        db.UserSessions.Add(session);
        user.LastLoginAt = now;
        await userManager.UpdateAsync(user);
        await db.SaveChangesAsync(ct);

        var principal = await CreatePrincipalWithSessionAsync(user, session.Id);
        var props = new AuthenticationProperties { IsPersistent = rememberMe, ExpiresUtc = expiresAt };
        await Http.SignInAsync(IdentityConstants.ApplicationScheme, principal, props);

        Http.User = principal;
        var tokens = antiforgery.GetAndStoreTokens(Http);
        var needs2faSetup = !user.TwoFactorEnabled && await IsWorkspace2faEnforcedAsync(user.Id, ct);
        await audit.RecordAsync("auth.login.success", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
        logger.LogInformation("User {UserId} signed in", user.Id);
        return new LoginResultDto(ToDto(user), tokens.RequestToken!, false, null, needs2faSetup);
    }

    private async Task<ClaimsPrincipal> CreatePrincipalWithSessionAsync(ApplicationUser user, Guid sessionId)
    {
        var principal = await signInManager.CreateUserPrincipalAsync(user);
        if (sessionId != Guid.Empty && principal.Identity is ClaimsIdentity id)
        {
            id.AddClaim(new Claim(SessionClaimType, sessionId.ToString()));
        }
        return principal;
    }

    private async Task RefreshCurrentSignInAsync(ApplicationUser user, Guid sessionId)
    {
        var principal = await CreatePrincipalWithSessionAsync(user, sessionId);
        var authResult = await Http.AuthenticateAsync(IdentityConstants.ApplicationScheme);
        var props = authResult.Properties ?? new AuthenticationProperties();
        await Http.SignInAsync(IdentityConstants.ApplicationScheme, principal, props);
        Http.User = principal;
    }

    private bool TryGetCurrentSessionId(out Guid sessionId)
    {
        var raw = Http.User?.FindFirstValue(SessionClaimType);
        return Guid.TryParse(raw, out sessionId);
    }

    private Task<bool> IsWorkspace2faEnforcedAsync(Guid userId, CancellationToken ct) =>
        db.WorkspaceMembers.AsNoTracking().AnyAsync(m =>
            m.UserId == userId &&
            (m.Role == WorkspaceRole.Owner || m.Role == WorkspaceRole.Admin) &&
            !m.Workspace!.IsArchived &&
            m.Workspace.RequireTwoFactorForAdmins, ct);

    private string CreateTwoFactorChallenge(Guid userId, bool rememberMe)
    {
        var protector = dataProtection.CreateProtector("TaskFlow.TwoFactorChallenge");
        var exp = clock.GetUtcNow().AddMinutes(5).ToUnixTimeSeconds();
        return protector.Protect($"{userId:N}|{ (rememberMe ? 1 : 0) }|{exp}");
    }

    private bool TryReadTwoFactorChallenge(string token, out Guid userId, out bool rememberMe)
    {
        userId = Guid.Empty;
        rememberMe = false;
        try
        {
            var protector = dataProtection.CreateProtector("TaskFlow.TwoFactorChallenge");
            var parts = protector.Unprotect(token).Split('|');
            if (parts.Length != 3) return false;
            if (!Guid.TryParse(parts[0], out userId)) return false;
            rememberMe = parts[1] == "1";
            if (!long.TryParse(parts[2], out var exp)) return false;
            return clock.GetUtcNow().ToUnixTimeSeconds() <= exp;
        }
        catch (Exception)
        {
            return false;
        }
    }

    private void SetRememberDeviceCookie(Guid userId)
    {
        var days = Math.Max(1, securityOptions.Value.RememberDeviceDays);
        var exp = clock.GetUtcNow().AddDays(days);
        var protector = dataProtection.CreateProtector("TaskFlow.RememberDevice");
        var value = protector.Protect($"{userId:N}|{exp.ToUnixTimeSeconds()}");
        var sec = securityOptions.Value;
        var securePolicy = Enum.TryParse<CookieSecurePolicy>(sec.CookieSecurePolicy, true, out var sp) ? sp : CookieSecurePolicy.Always;
        Http.Response.Cookies.Append(RememberDeviceCookieName, value, new CookieOptions
        {
            HttpOnly = true,
            IsEssential = true,
            SameSite = SameSiteMode.Lax,
            Secure = securePolicy == CookieSecurePolicy.Always || Http.Request.IsHttps,
            Expires = exp
        });
    }

    private bool HasValidRememberDeviceCookie(Guid userId)
    {
        if (!Http.Request.Cookies.TryGetValue(RememberDeviceCookieName, out var raw) || string.IsNullOrWhiteSpace(raw))
            return false;
        try
        {
            var protector = dataProtection.CreateProtector("TaskFlow.RememberDevice");
            var parts = protector.Unprotect(raw).Split('|');
            return parts.Length == 2
                && Guid.TryParse(parts[0], out var cookieUserId)
                && cookieUserId == userId
                && long.TryParse(parts[1], out var exp)
                && clock.GetUtcNow().ToUnixTimeSeconds() <= exp;
        }
        catch (Exception)
        {
            return false;
        }
    }

    private async Task SendConfirmationAsync(ApplicationUser user, CancellationToken ct)
    {
        var token = Encode(await userManager.GenerateEmailConfirmationTokenAsync(user));
        await email.SendAsync(EmailTemplates.ConfirmEmail(user.Email!, user.FullName, links.ConfirmEmail(user.Id, token)), ct);
    }

    internal static AuthUserDto ToDto(ApplicationUser u) => new(
        u.Id, u.Email!, u.FullName, u.EmailConfirmed, u.JobTitle,
        u.AvatarStorageKey is null ? null : $"/api/v1/users/{u.Id}/avatar", u.CreatedAt, u.LastLoginAt);

    internal static string Encode(string token) => WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));

    internal static string? Decode(string token)
    {
        try { return Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(token)); }
        catch (FormatException) { return null; }
    }

    internal static ValidationAppException ToValidation(IdentityResult result, string defaultField)
    {
        var errors = result.Errors
            .GroupBy(e => e.Code.StartsWith("Password", StringComparison.Ordinal) ? defaultField
                : e.Code.Contains("Email", StringComparison.Ordinal) || e.Code.Contains("UserName", StringComparison.Ordinal) ? "email"
                : defaultField)
            .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray());
        return new ValidationAppException(errors);
    }
}
