using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using System.Security.Claims;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Infrastructure.Security;

namespace TaskFlow.Api.Features.Auth;

/// <summary>Registration, e-mail confirmation, cookie sign-in/out, 2FA, sessions, password flows and CSRF bootstrap.</summary>
public sealed class AuthController(IAuthService auth, IOptions<GoogleAuthSettings> googleOptions, IOptions<AppUrlOptions> appOptions) : ApiControllerBase
{
    public const string RateLimitPolicy = "auth-sensitive";

    /// <summary>
    /// Issues a CSRF request token (and sets the antiforgery cookie). Call once on page load and again after
    /// login/logout; send the value in the <c>X-XSRF-TOKEN</c> header on every POST/PUT/PATCH/DELETE.
    /// </summary>
    [AllowAnonymous, SkipCsrf]
    [HttpGet("auth/csrf-token"), HttpPost("auth/csrf-token")]
    public ActionResult<ApiResponse<CsrfTokenDto>> CsrfToken() => Success(auth.IssueCsrfToken());

    /// <summary>Creates an account and e-mails a confirmation link. Same 202 response whether or not the e-mail exists.</summary>
    [AllowAnonymous, EnableRateLimiting(RateLimitPolicy), ServiceFilter(typeof(AuthAccountRateLimitFilter))]
    [HttpPost("auth/register")]
    [ProducesResponseType<ApiResponse<MessageResult>>(StatusCodes.Status202Accepted)]
    public async Task<IActionResult> Register(RegisterRequest request, CancellationToken ct)
    {
        await auth.RegisterAsync(request, ct);
        const string message = "Registration received. Check your inbox for a confirmation link.";
        return Accepted(ApiResponse.Ok(new MessageResult(message), message));
    }

    [AllowAnonymous, EnableRateLimiting(RateLimitPolicy)]
    [HttpPost("auth/verify-email")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> VerifyEmail(VerifyEmailRequest request, CancellationToken ct)
    {
        await auth.VerifyEmailAsync(request, ct);
        return Done("E-mail confirmed. You can now sign in.");
    }

    [AllowAnonymous, EnableRateLimiting(RateLimitPolicy), ServiceFilter(typeof(AuthAccountRateLimitFilter))]
    [HttpPost("auth/resend-verification")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> ResendVerification(EmailOnlyRequest request, CancellationToken ct)
    {
        await auth.ResendVerificationAsync(request.Email, ct);
        return Done("If the account exists and is not yet confirmed, a new confirmation e-mail has been sent.");
    }

    /// <summary>Cookie sign-in. Returns the user summary (or 2FA challenge) and a fresh CSRF token.</summary>
    [AllowAnonymous, EnableRateLimiting(RateLimitPolicy), ServiceFilter(typeof(AuthAccountRateLimitFilter))]
    [HttpPost("auth/login")]
    public async Task<ActionResult<ApiResponse<LoginResultDto>>> Login(LoginRequest request, CancellationToken ct) =>
        Success(await auth.LoginAsync(request, ct), "Signed in.");

    [AllowAnonymous, EnableRateLimiting(RateLimitPolicy)]
    [HttpPost("auth/2fa/verify")]
    public async Task<ActionResult<ApiResponse<LoginResultDto>>> VerifyTwoFactor(VerifyTwoFactorRequest request, CancellationToken ct) =>
        Success(await auth.VerifyTwoFactorAsync(request, ct), "Two-factor verification succeeded.");

    [HttpGet("auth/2fa/status")]
    public async Task<ActionResult<ApiResponse<TwoFactorStatusDto>>> TwoFactorStatus(CancellationToken ct) =>
        Success(await auth.GetTwoFactorStatusAsync(ct));

    [HttpPost("auth/2fa/setup")]
    public async Task<ActionResult<ApiResponse<TwoFactorSetupDto>>> BeginTwoFactorSetup(CancellationToken ct) =>
        Success(await auth.BeginTwoFactorSetupAsync(ct));

    [HttpPost("auth/2fa/enable")]
    public async Task<ActionResult<ApiResponse<RecoveryCodesDto>>> EnableTwoFactor(EnableTwoFactorRequest request, CancellationToken ct) =>
        Success(await auth.EnableTwoFactorAsync(request, ct), "Two-factor authentication enabled.");

    [HttpPost("auth/2fa/disable")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> DisableTwoFactor(StepUpRequest request, CancellationToken ct)
    {
        await auth.DisableTwoFactorAsync(request, ct);
        return Done("Two-factor authentication disabled.");
    }

    [HttpPost("auth/2fa/recovery-codes")]
    public async Task<ActionResult<ApiResponse<RecoveryCodesDto>>> RegenerateRecoveryCodes(StepUpRequest request, CancellationToken ct) =>
        Success(await auth.RegenerateRecoveryCodesAsync(request, ct), "Recovery codes regenerated.");

    [HttpPost("auth/step-up")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> VerifyStepUp(StepUpRequest request, CancellationToken ct)
    {
        await auth.VerifyStepUpAsync(request, ct);
        return Done("Identity confirmed.");
    }

    [HttpPost("auth/logout")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> Logout()
    {
        await auth.LogoutAsync();
        return Done("Signed out.");
    }

    /// <summary>Revokes all sessions and rotates the security stamp.</summary>
    [HttpPost("auth/sign-out-everywhere")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> SignOutEverywhere(CancellationToken ct)
    {
        await auth.SignOutEverywhereAsync(ct);
        return Done("All sessions have been signed out.");
    }

    [HttpGet("users/me/sessions")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<UserSessionDto>>>> ListSessions(CancellationToken ct) =>
        Success(await auth.ListSessionsAsync(ct));

    [HttpDelete("users/me/sessions/{sessionId:guid}")]
    public async Task<IActionResult> RevokeSession(Guid sessionId, CancellationToken ct)
    {
        await auth.RevokeSessionAsync(sessionId, ct);
        return NoContent();
    }

    /// <summary>Session check used on page load. 401 JSON when not signed in.</summary>
    [HttpGet("auth/me")]
    public async Task<ActionResult<ApiResponse<SessionDto>>> Me(CancellationToken ct) =>
        Success(await auth.GetSessionAsync(ct));

    [AllowAnonymous, EnableRateLimiting(RateLimitPolicy), ServiceFilter(typeof(AuthAccountRateLimitFilter))]
    [HttpPost("auth/forgot-password")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> ForgotPassword(EmailOnlyRequest request, CancellationToken ct)
    {
        await auth.ForgotPasswordAsync(request.Email, ct);
        return Done("If an account with that e-mail exists, a password reset link has been sent.");
    }

    [AllowAnonymous, EnableRateLimiting(RateLimitPolicy), ServiceFilter(typeof(AuthAccountRateLimitFilter))]
    [HttpPost("auth/reset-password")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> ResetPassword(ResetPasswordRequest request, CancellationToken ct)
    {
        await auth.ResetPasswordAsync(request, ct);
        return Done("Your password has been reset. You can now sign in.");
    }

    [EnableRateLimiting(RateLimitPolicy)]
    [HttpPost("auth/change-password")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> ChangePassword(ChangePasswordRequest request, CancellationToken ct)
    {
        await auth.ChangePasswordAsync(request, ct);
        return Done("Password changed.");
    }

    [AllowAnonymous, EnableRateLimiting(RateLimitPolicy)]
    [HttpPost("auth/confirm-email-change")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> ConfirmEmailChange(ConfirmEmailChangeRequest request, CancellationToken ct)
    {
        await auth.ConfirmEmailChangeAsync(request, ct);
        return Done("Your e-mail address has been updated.");
    }

    [AllowAnonymous]
    [HttpGet("auth/external/providers")]
    public ActionResult<ApiResponse<ExternalProvidersDto>> ExternalProviders() =>
        Success(auth.GetExternalProviders());

    [AllowAnonymous]
    [HttpGet("auth/external/google/challenge")]
    public IActionResult GoogleChallenge()
    {
        var g = googleOptions.Value;
        if (!g.Enabled || string.IsNullOrWhiteSpace(g.ClientId) || string.IsNullOrWhiteSpace(g.ClientSecret))
            return Redirect(appOptions.Value.FrontendBaseUrl.TrimEnd('/') + "/pages/auth/login.html?error=external_auth_disabled");
        var redirect = Url.Action(nameof(GoogleCallback), "Auth");
        return Challenge(new AuthenticationProperties { RedirectUri = redirect }, "Google");
    }

    [AllowAnonymous]
    [HttpGet("auth/external/google/callback")]
    public async Task<IActionResult> GoogleCallback(CancellationToken ct)
    {
        var g = googleOptions.Value;
        if (!g.Enabled || string.IsNullOrWhiteSpace(g.ClientId) || string.IsNullOrWhiteSpace(g.ClientSecret))
            return Redirect(appOptions.Value.FrontendBaseUrl.TrimEnd('/') + "/pages/auth/login.html?error=external_auth_disabled");

        var ext = await HttpContext.AuthenticateAsync("ExternalCookie");
        if (!ext.Succeeded || ext.Principal is null)
            return Redirect(appOptions.Value.FrontendBaseUrl.TrimEnd('/') + "/pages/auth/login.html?error=external_failed");

        var emailVerified = ext.Principal.FindFirstValue("email_verified");
        if (!string.Equals(emailVerified, "true", StringComparison.OrdinalIgnoreCase))
            return Redirect(appOptions.Value.FrontendBaseUrl.TrimEnd('/') + "/pages/auth/login.html?error=email_not_verified");

        var email = ext.Principal.FindFirstValue(ClaimTypes.Email);
        var key = ext.Principal.FindFirstValue(ClaimTypes.NameIdentifier);
        var name = ext.Principal.FindFirstValue(ClaimTypes.Name) ?? string.Empty;
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(key))
            return Redirect(appOptions.Value.FrontendBaseUrl.TrimEnd('/') + "/pages/auth/login.html?error=external_failed");

        var loginPage = appOptions.Value.FrontendBaseUrl.TrimEnd('/') + "/pages/auth/login.html";
        try
        {
            await auth.CompleteExternalLoginAsync(email, name, "Google", key, ct);
        }
        catch (AppException ex) when (ex.StatusCode < 500)
        {
            // This is a browser navigation: send the user back to the sign-in page instead of showing raw JSON.
            await HttpContext.SignOutAsync("ExternalCookie");
            return Redirect(loginPage + "?error=" + Uri.EscapeDataString(ex.Code));
        }
        await HttpContext.SignOutAsync("ExternalCookie");
        return Redirect(appOptions.Value.FrontendBaseUrl.TrimEnd('/') + "/pages/app/dashboard/index.html");
    }
}
