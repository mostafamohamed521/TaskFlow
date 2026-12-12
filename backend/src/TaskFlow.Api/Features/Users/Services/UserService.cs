using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Auth;
using TaskFlow.Api.Features.Workspaces;
using TaskFlow.Api.Infrastructure.Email;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Infrastructure.Security;
using TaskFlow.Api.Infrastructure.Storage;

namespace TaskFlow.Api.Features.Users;

public sealed class UserService(
    TaskFlowDbContext db,
    UserManager<ApplicationUser> userManager,
    SignInManager<ApplicationUser> signInManager,
    ICurrentUser currentUser,
    IFileStorageService storage,
    IEmailService email,
    LinkBuilder links,
    IStepUpAuthService stepUp,
    ISecurityAuditService audit,
    TimeProvider clock) : IUserService
{
    public async Task<UserProfileDto> GetMeAsync(CancellationToken ct) => ToDto(await LoadMeAsync(ct));

    public async Task<UserProfileDto> UpdateMeAsync(UpdateProfileRequest r, CancellationToken ct)
    {
        var user = await LoadMeAsync(ct);
        if (r.FullName is not null) user.FullName = r.FullName.Trim();
        if (r.JobTitle is not null) user.JobTitle = string.IsNullOrWhiteSpace(r.JobTitle) ? null : r.JobTitle.Trim();
        if (r.PhoneNumber is not null) user.PhoneNumber = string.IsNullOrWhiteSpace(r.PhoneNumber) ? null : r.PhoneNumber.Trim();
        var result = await userManager.UpdateAsync(user);
        if (!result.Succeeded) throw AuthService.ToValidation(result, "fullName");
        return ToDto(user);
    }

    public async Task RequestEmailChangeAsync(ChangeEmailRequest r, CancellationToken ct)
    {
        var user = await LoadMeAsync(ct);
        await stepUp.VerifyAsync(user, r.CurrentPassword, r.TwoFactorCode, ct);

        var newEmail = r.NewEmail.Trim();
        if (string.Equals(newEmail, user.Email, StringComparison.OrdinalIgnoreCase))
            throw new ValidationAppException("newEmail", "This is already your e-mail address.");
        if (await userManager.FindByEmailAsync(newEmail) is not null)
            return; // anti-enumeration: do not reveal that another account uses it

        var token = AuthService.Encode(await userManager.GenerateChangeEmailTokenAsync(user, newEmail));
        await email.SendAsync(EmailTemplates.ConfirmEmailChange(newEmail, links.ConfirmEmailChange(user.Id, newEmail, token)), ct);
        if (!string.IsNullOrWhiteSpace(user.Email))
        {
            await email.SendAsync(EmailTemplates.SecurityAlertEmailChangeOldAddress(
                user.Email, user.FullName, TextNormalizer.MaskEmail(newEmail), clock.GetUtcNow().UtcDateTime, links.SecuritySettings()), ct);
        }
        await audit.RecordAsync("auth.email.change_requested", "Success", actorUserId: user.Id, email: user.Email,
            details: new { targetMasked = TextNormalizer.MaskEmail(newEmail) }, ct: ct);
    }

    public async Task<UserPreferencesDto> GetPreferencesAsync(CancellationToken ct) =>
        ToDto(await UserPreferenceStore.GetOrCreateAsync(db, currentUser.UserId, ct));

    public async Task<UserPreferencesDto> UpdatePreferencesAsync(UpdatePreferencesRequest r, CancellationToken ct)
    {
        var p = await UserPreferenceStore.GetOrCreateAsync(db, currentUser.UserId, ct);
        p.TimeZone = r.TimeZone;
        p.Currency = r.Currency;
        p.Language = r.Language;
        p.Theme = r.Theme!.Value;
        p.WeekStartsOn = r.WeekStartsOn!.Value;
        await db.SaveChangesAsync(ct);
        return ToDto(p);
    }

    public async Task<UserProfileDto> UploadAvatarAsync(IFormFile file, CancellationToken ct)
    {
        var user = await LoadMeAsync(ct);
        var stored = await storage.SaveAsync(file, FileCategory.Avatar, ct);
        var old = user.AvatarStorageKey;
        user.AvatarStorageKey = stored.StorageKey;
        user.AvatarContentType = stored.ContentType;
        var result = await userManager.UpdateAsync(user);
        if (!result.Succeeded)
        {
            await storage.DeleteAsync(stored.StorageKey, ct);
            throw AuthService.ToValidation(result, "file");
        }
        if (old is not null) await storage.DeleteAsync(old, ct);
        return ToDto(user);
    }

    public async Task DeleteAvatarAsync(CancellationToken ct)
    {
        var user = await LoadMeAsync(ct);
        if (user.AvatarStorageKey is null) return;
        var old = user.AvatarStorageKey;
        user.AvatarStorageKey = null;
        user.AvatarContentType = null;
        await userManager.UpdateAsync(user);
        await storage.DeleteAsync(old, ct);
    }

    public async Task<(Stream Stream, string ContentType)> GetAvatarAsync(Guid userId, CancellationToken ct)
    {
        var me = currentUser.UserId;
        if (userId != me)
        {
            var shares = await db.WorkspaceMembers.AnyAsync(a => a.UserId == me &&
                             db.WorkspaceMembers.Any(b => b.UserId == userId && b.WorkspaceId == a.WorkspaceId), ct)
                         || await db.ClientUsers.AnyAsync(cu => cu.UserId == me &&
                             db.WorkspaceMembers.Any(m => m.UserId == userId && m.WorkspaceId == cu.Client!.WorkspaceId), ct);
            if (!shares) throw new NotFoundException("Avatar");
        }
        var info = await db.Users.AsNoTracking().Where(u => u.Id == userId && !u.IsDeleted)
            .Select(u => new { u.AvatarStorageKey, u.AvatarContentType }).FirstOrDefaultAsync(ct);
        if (info?.AvatarStorageKey is null) throw new NotFoundException("Avatar");
        return (await storage.OpenReadAsync(info.AvatarStorageKey, ct), info.AvatarContentType ?? "application/octet-stream");
    }

    public async Task<AccountExportDto> ExportMyDataAsync(StepUpRequest request, CancellationToken ct)
    {
        var user = await LoadMeAsync(ct);
        await stepUp.VerifyAsync(user, request.CurrentPassword, request.TwoFactorCode, ct);

        var now = clock.GetUtcNow().UtcDateTime;
        var prefs = await UserPreferenceStore.GetOrCreateAsync(db, user.Id, ct);
        var workspaces = await db.WorkspaceMembers.AsNoTracking()
            .Where(m => m.UserId == user.Id)
            .Select(m => new ExportWorkspaceItem(m.WorkspaceId, m.Workspace!.Name, m.Role.ToString(), m.JoinedAt))
            .ToListAsync(ct);
        var tasks = await db.Tasks.AsNoTracking().IgnoreQueryFilters()
            .Where(t => t.CreatedById == user.Id)
            .OrderByDescending(t => t.CreatedAt)
            .Take(500)
            .Select(t => new ExportTaskItem(t.Id, t.ProjectId, t.Title, t.Status.ToString(), t.CreatedAt))
            .ToListAsync(ct);
        var entries = await db.TimeEntries.AsNoTracking()
            .Where(e => e.UserId == user.Id)
            .OrderByDescending(e => e.StartedAt)
            .Take(1000)
            .Select(e => new ExportTimeEntryItem(e.Id, e.ProjectId, e.TaskId, e.StartedAt, e.EndedAt, e.DurationSeconds, e.Description))
            .ToListAsync(ct);
        var sessions = await db.UserSessions.AsNoTracking()
            .Where(s => s.UserId == user.Id && !s.IsRevoked && s.ExpiresAt > now)
            .OrderByDescending(s => s.LastSeenAt)
            .Select(s => new UserSessionDto(s.Id, s.UserAgent, s.IpPrefix, s.CreatedAt, s.LastSeenAt, s.ExpiresAt, false))
            .ToListAsync(ct);

        await audit.RecordAsync("privacy.data_exported", "Success", actorUserId: user.Id, email: user.Email, ct: ct);
        return new AccountExportDto(now, ToDto(user), ToDto(prefs), workspaces, tasks, entries, sessions);
    }

    public async Task DeleteMyAccountAsync(DeleteAccountRequest request, CancellationToken ct)
    {
        var user = await LoadMeAsync(ct);
        await stepUp.VerifyAsync(user, request.CurrentPassword, request.TwoFactorCode, ct);

        if (!string.IsNullOrWhiteSpace(request.Confirmation) &&
            !string.Equals(request.Confirmation.Trim(), "DELETE", StringComparison.OrdinalIgnoreCase))
        {
            throw new ValidationAppException("confirmation", "Type DELETE to confirm account deletion.");
        }

        var ownsActiveWorkspace = await db.WorkspaceMembers.AsNoTracking()
            .AnyAsync(m => m.UserId == user.Id && m.Role == WorkspaceRole.Owner && !m.Workspace!.IsArchived, ct);
        if (ownsActiveWorkspace)
            throw new BusinessRuleException("Transfer ownership or archive your owned workspaces before deleting your account.", "sole_workspace_owner");

        var now = clock.GetUtcNow().UtcDateTime;
        var oldAvatar = user.AvatarStorageKey;
        var anonymizedEmail = $"deleted-{user.Id:N}@anonymized.invalid";

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.ProjectMembers.Where(pm => pm.UserId == user.Id).ExecuteDeleteAsync(ct);
        await db.TaskAssignees.IgnoreQueryFilters().Where(a => a.UserId == user.Id).ExecuteDeleteAsync(ct);
        await db.TimerStates.Where(t => t.UserId == user.Id).ExecuteDeleteAsync(ct);
        await db.ClientUsers.Where(c => c.UserId == user.Id).ExecuteDeleteAsync(ct);
        await db.WorkspaceMembers.Where(m => m.UserId == user.Id && m.Role != WorkspaceRole.Owner).ExecuteDeleteAsync(ct);
        await db.Notifications.Where(n => n.UserId == user.Id).ExecuteDeleteAsync(ct);
        await db.UserPreferences.Where(p => p.UserId == user.Id).ExecuteDeleteAsync(ct);
        await db.UserSessions.Where(s => s.UserId == user.Id && !s.IsRevoked)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.IsRevoked, true).SetProperty(x => x.RevokedAt, now), ct);

        user.IsDeleted = true;
        user.DeletedAt = now;
        user.FullName = "Deleted User";
        user.JobTitle = null;
        user.PhoneNumber = null;
        user.AvatarStorageKey = null;
        user.AvatarContentType = null;
        user.Email = anonymizedEmail;
        user.UserName = anonymizedEmail;
        user.NormalizedEmail = anonymizedEmail.ToUpperInvariant();
        user.NormalizedUserName = anonymizedEmail.ToUpperInvariant();
        user.EmailConfirmed = false;
        user.TwoFactorEnabled = false;
        user.PasswordHash = null;
        user.LockoutEnabled = true;
        user.LockoutEnd = DateTimeOffset.MaxValue;
        await userManager.UpdateSecurityStampAsync(user);
        await userManager.UpdateAsync(user);
        await tx.CommitAsync(ct);

        if (oldAvatar is not null) await storage.DeleteAsync(oldAvatar, ct);
        await signInManager.SignOutAsync();
        await audit.RecordAsync("privacy.account_deleted", "Success", actorUserId: user.Id, ct: ct);
    }

    private async Task<ApplicationUser> LoadMeAsync(CancellationToken ct) =>
        await userManager.FindByIdAsync(currentUser.UserId.ToString()) is { IsDeleted: false } u
            ? u
            : throw new UnauthorizedAppException();

    private static UserProfileDto ToDto(ApplicationUser u) => new(
        u.Id, u.Email!, u.FullName, u.JobTitle, u.PhoneNumber,
        u.AvatarStorageKey is null ? null : $"/api/v1/users/{u.Id}/avatar",
        u.EmailConfirmed, u.CreatedAt, u.LastLoginAt);

    private static UserPreferencesDto ToDto(UserPreference p) => new(p.TimeZone, p.Currency, p.Language, p.Theme, p.WeekStartsOn);
}
