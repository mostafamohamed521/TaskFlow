using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Email;
using TaskFlow.Api.Infrastructure.Security;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Workspaces;

/// <summary>
/// Workspace invitations: hashed single-use tokens with expiry, one pending invitation per (workspace, e-mail),
/// acceptance only by the signed-in account whose e-mail matches. Status transitions use conditional updates so
/// two concurrent accepts cannot both succeed.
/// </summary>
public sealed class InvitationService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IAccessService access,
    IActivityLogger activity,
    INotificationDispatcher notifications,
    IEmailService email,
    LinkBuilder links,
    IOptions<InvitationSettings> settings,
    ISecurityAuditService audit,
    TimeProvider clock) : IInvitationService
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task<InvitationDto> CreateAsync(Guid workspaceId, CreateInvitationRequest r, CancellationToken ct)
    {
        var acc = await access.RequireWorkspaceAsync(workspaceId, WorkspaceAction.InviteMembers, ct, requireActive: true);
        var role = r.Role!.Value;
        if (!PermissionRules.CanGrantRole(acc.Role, role))
            throw new ForbiddenException(role == WorkspaceRole.Owner
                ? "Ownership cannot be granted by invitation."
                : "Your role cannot invite members with this role.");

        var emailAddress = r.Email.Trim();
        var normalized = TextNormalizer.NormalizeEmail(emailAddress);

        var alreadyMember = await db.WorkspaceMembers.AnyAsync(m => m.WorkspaceId == workspaceId && m.User!.NormalizedEmail == normalized, ct);
        if (alreadyMember) throw new ConflictException("This person is already a member of the workspace.", "already_member");

        // Expire stale pending rows so the "one pending invitation" index frees up.
        await db.WorkspaceInvitations
            .Where(i => i.WorkspaceId == workspaceId && i.EmailNormalized == normalized && i.Status == InvitationStatus.Pending && i.ExpiresAt <= Now)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.Status, InvitationStatus.Expired), ct);

        if (await db.WorkspaceInvitations.AnyAsync(i => i.WorkspaceId == workspaceId && i.EmailNormalized == normalized && i.Status == InvitationStatus.Pending, ct))
            throw new ConflictException("A pending invitation already exists for this e-mail. Use resend instead.", "invitation_pending");

        var token = SecureTokens.Create();
        var invitation = new WorkspaceInvitation
        {
            Id = Guid.CreateVersion7(),
            WorkspaceId = workspaceId,
            Email = emailAddress,
            EmailNormalized = normalized,
            Role = role,
            TokenHash = SecureTokens.Hash(token),
            ExpiresAt = Now.AddDays(settings.Value.WorkspaceInvitationDays),
            InvitedById = currentUser.UserId,
            CreatedAt = Now,
            LastSentAt = Now,
            SendCount = 1
        };
        db.WorkspaceInvitations.Add(invitation);

        var invitee = await db.Users.AsNoTracking().Where(u => u.NormalizedEmail == normalized).Select(u => (Guid?)u.Id).FirstOrDefaultAsync(ct);
        var ws = await db.Workspaces.AsNoTracking().Where(w => w.Id == workspaceId).Select(w => new { w.Name }).FirstAsync(ct);
        if (invitee is { } inviteeId)
            await notifications.NotifyAsync([inviteeId], NotificationType.WorkspaceInvitation, "Workspace invitation",
                $"You were invited to join \"{ws.Name}\" as {role}.", "workspace-invitation", invitation.Id, ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (DbExceptionClassifier.IsUniqueViolation(ex))
        {
            throw new ConflictException("A pending invitation already exists for this e-mail. Use resend instead.", "invitation_pending");
        }

        await SendAsync(invitation, token, ws.Name, ct);
        await audit.RecordAsync("invitation.created", "Success", workspaceId: workspaceId, actorUserId: currentUser.UserId, email: emailAddress, details: new { invitation.Id, role = role.ToString() }, ct: ct);
        return await LoadDtoAsync(invitation.Id, ct);
    }

    public async Task<PagedResult<InvitationDto>> ListAsync(Guid workspaceId, InvitationListQuery query, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(workspaceId, WorkspaceAction.ViewInvitations, ct);
        var now = Now;
        var q = db.WorkspaceInvitations.AsNoTracking().Where(i => i.WorkspaceId == workspaceId);
        q = query.Status switch
        {
            InvitationStatus.Pending => q.Where(i => i.Status == InvitationStatus.Pending && i.ExpiresAt > now),
            InvitationStatus.Expired => q.Where(i => i.Status == InvitationStatus.Expired || (i.Status == InvitationStatus.Pending && i.ExpiresAt <= now)),
            { } s => q.Where(i => i.Status == s),
            null => q
        };
        if (query.SearchTerm is { } term) q = q.Where(i => i.Email.Contains(term));
        return await q.OrderByDescending(i => i.CreatedAt).ThenBy(i => i.Id)
            .Select(i => new InvitationDto(i.Id, i.Email, i.Role,
                i.Status == InvitationStatus.Pending && i.ExpiresAt <= now ? InvitationStatus.Expired : i.Status,
                i.ExpiresAt, i.CreatedAt,
                db.Users.Where(u => u.Id == i.InvitedById).Select(u => u.FullName).FirstOrDefault() ?? "",
                i.LastSentAt, i.SendCount))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<InvitationDto> ResendAsync(Guid workspaceId, Guid invitationId, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(workspaceId, WorkspaceAction.InviteMembers, ct, requireActive: true);
        var inv = await db.WorkspaceInvitations.FirstOrDefaultAsync(i => i.Id == invitationId && i.WorkspaceId == workspaceId, ct)
                  ?? throw new NotFoundException("Invitation");
        if (inv.Status != InvitationStatus.Pending)
            throw new ConflictException($"Only pending invitations can be resent (current status: {inv.Status}).", "invitation_not_pending");

        // Rotating the hash revokes the previously e-mailed link.
        var token = SecureTokens.Create();
        inv.TokenHash = SecureTokens.Hash(token);
        inv.ExpiresAt = Now.AddDays(settings.Value.WorkspaceInvitationDays);
        inv.LastSentAt = Now;
        inv.SendCount++;
        await db.SaveChangesAsync(ct);

        var wsName = await db.Workspaces.Where(w => w.Id == workspaceId).Select(w => w.Name).FirstAsync(ct);
        await SendAsync(inv, token, wsName, ct);
        return await LoadDtoAsync(inv.Id, ct);
    }

    public async Task RevokeAsync(Guid workspaceId, Guid invitationId, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(workspaceId, WorkspaceAction.InviteMembers, ct);
        var exists = await db.WorkspaceInvitations.AnyAsync(i => i.Id == invitationId && i.WorkspaceId == workspaceId, ct);
        if (!exists) throw new NotFoundException("Invitation");
        var updated = await db.WorkspaceInvitations
            .Where(i => i.Id == invitationId && i.Status == InvitationStatus.Pending)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.Status, InvitationStatus.Revoked).SetProperty(i => i.RespondedAt, Now), ct);
        if (updated == 0) throw new ConflictException("Only pending invitations can be revoked.", "invitation_not_pending");
        await audit.RecordAsync("invitation.revoked", "Success", workspaceId: workspaceId, actorUserId: currentUser.UserId, details: new { invitationId }, ct: ct);
    }

    public async Task<InvitationPreviewDto> PreviewAsync(string token, CancellationToken ct)
    {
        var inv = await FindByTokenAsync(token, ct);
        var status = inv.Status == InvitationStatus.Pending && inv.ExpiresAt <= Now ? InvitationStatus.Expired : inv.Status;
        var info = await db.Workspaces.AsNoTracking().Where(w => w.Id == inv.WorkspaceId)
            .Select(w => new { w.Name, w.Type }).FirstAsync(ct);
        var inviter = await db.Users.Where(u => u.Id == inv.InvitedById).Select(u => u.FullName).FirstOrDefaultAsync(ct) ?? "";
        return new InvitationPreviewDto(inv.WorkspaceId, info.Name, info.Type, inv.Role, inviter,
            TextNormalizer.MaskEmail(inv.Email), status, inv.ExpiresAt);
    }

    public async Task<AcceptInvitationResultDto> AcceptAsync(string token, CancellationToken ct) =>
        await AcceptCoreAsync(await FindByTokenAsync(token, ct), ct);

    public async Task RejectAsync(string token, CancellationToken ct) =>
        await RejectCoreAsync(await FindByTokenAsync(token, ct), ct);

    public async Task<IReadOnlyList<MyInvitationDto>> ListMineAsync(CancellationToken ct)
    {
        var normalized = await MyNormalizedEmailAsync(ct);
        var now = Now;
        return await db.WorkspaceInvitations.AsNoTracking()
            .Where(i => i.EmailNormalized == normalized && i.Status == InvitationStatus.Pending && i.ExpiresAt > now)
            .OrderByDescending(i => i.CreatedAt)
            .Select(i => new MyInvitationDto(i.Id, i.WorkspaceId, i.Workspace!.Name, i.Role,
                db.Users.Where(u => u.Id == i.InvitedById).Select(u => u.FullName).FirstOrDefault() ?? "", i.ExpiresAt))
            .Take(50)
            .ToListAsync(ct);
    }

    public async Task<AcceptInvitationResultDto> AcceptMineAsync(Guid invitationId, CancellationToken ct) =>
        await AcceptCoreAsync(await FindMineAsync(invitationId, ct), ct);

    public async Task RejectMineAsync(Guid invitationId, CancellationToken ct) =>
        await RejectCoreAsync(await FindMineAsync(invitationId, ct), ct);

    // ------------------------------------------------------------------ internals

    private async Task<AcceptInvitationResultDto> AcceptCoreAsync(WorkspaceInvitation inv, CancellationToken ct)
    {
        await EnsureRespondableAsync(inv, ct);
        var userId = currentUser.UserId;
        var now = Now;

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Conditional single-use transition; a concurrent/replayed accept updates 0 rows.
        var updated = await db.WorkspaceInvitations
            .Where(i => i.Id == inv.Id && i.Status == InvitationStatus.Pending && i.ExpiresAt > now)
            .ExecuteUpdateAsync(s => s
                .SetProperty(i => i.Status, InvitationStatus.Accepted)
                .SetProperty(i => i.AcceptedById, userId)
                .SetProperty(i => i.RespondedAt, now), ct);
        if (updated == 0) throw new ConflictException("This invitation has already been used.", "invitation_used");

        var alreadyMember = await db.WorkspaceMembers.AnyAsync(m => m.WorkspaceId == inv.WorkspaceId && m.UserId == userId, ct);
        if (!alreadyMember)
        {
            db.WorkspaceMembers.Add(new WorkspaceMember
            {
                Id = Guid.CreateVersion7(), WorkspaceId = inv.WorkspaceId, UserId = userId, Role = inv.Role, JoinedAt = now
            });
            var name = await db.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstAsync(ct);
            activity.Log(inv.WorkspaceId, null, null, ActivityTypes.MemberJoined, $"{name} joined as {inv.Role}", new { userId, inv.Role });
            await notifications.NotifyAsync([inv.InvitedById], NotificationType.WorkspaceMembership, "Invitation accepted",
                $"{name} accepted your invitation and joined as {inv.Role}.", "workspace", inv.WorkspaceId, ct);
            await db.SaveChangesAsync(ct);
        }
        await tx.CommitAsync(ct);
        await audit.RecordAsync("invitation.accepted", "Success", workspaceId: inv.WorkspaceId, actorUserId: userId, email: inv.Email, details: new { inv.Id, role = inv.Role.ToString() }, ct: ct);

        var wsName = await db.Workspaces.Where(w => w.Id == inv.WorkspaceId).Select(w => w.Name).FirstAsync(ct);
        var role = alreadyMember
            ? await db.WorkspaceMembers.Where(m => m.WorkspaceId == inv.WorkspaceId && m.UserId == userId).Select(m => m.Role).FirstAsync(ct)
            : inv.Role;
        return new AcceptInvitationResultDto(inv.WorkspaceId, wsName, role);
    }

    private async Task RejectCoreAsync(WorkspaceInvitation inv, CancellationToken ct)
    {
        await EnsureRespondableAsync(inv, ct);
        var now = Now;
        var updated = await db.WorkspaceInvitations
            .Where(i => i.Id == inv.Id && i.Status == InvitationStatus.Pending)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.Status, InvitationStatus.Rejected).SetProperty(i => i.RespondedAt, now), ct);
        if (updated == 0) throw new ConflictException("This invitation has already been used.", "invitation_used");
    }

    private async Task EnsureRespondableAsync(WorkspaceInvitation inv, CancellationToken ct)
    {
        var normalized = await MyNormalizedEmailAsync(ct);
        if (!string.Equals(inv.EmailNormalized, normalized, StringComparison.Ordinal))
            throw new ForbiddenException("This invitation was sent to a different e-mail address. Sign in with that account.", "invitation_email_mismatch");

        switch (inv.Status)
        {
            case InvitationStatus.Accepted:
            case InvitationStatus.Rejected:
                throw new ConflictException("This invitation has already been used.", "invitation_used");
            case InvitationStatus.Revoked:
                throw new ConflictException("This invitation was revoked.", "invitation_revoked");
            case InvitationStatus.Expired:
                throw new ConflictException("This invitation has expired. Ask for a new one.", "invitation_expired");
        }
        if (inv.ExpiresAt <= Now)
        {
            await db.WorkspaceInvitations.Where(i => i.Id == inv.Id && i.Status == InvitationStatus.Pending)
                .ExecuteUpdateAsync(s => s.SetProperty(i => i.Status, InvitationStatus.Expired), ct);
            throw new ConflictException("This invitation has expired. Ask for a new one.", "invitation_expired");
        }
    }

    private async Task<string> MyNormalizedEmailAsync(CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var user = await db.Users.AsNoTracking().Where(u => u.Id == userId)
            .Select(u => new { u.NormalizedEmail, u.EmailConfirmed }).FirstOrDefaultAsync(ct) ?? throw new UnauthorizedAppException();
        if (!user.EmailConfirmed)
            throw new ForbiddenException("Confirm your e-mail address before accepting invitations.", "email_not_confirmed");
        return user.NormalizedEmail ?? string.Empty;
    }

    private async Task<WorkspaceInvitation> FindByTokenAsync(string token, CancellationToken ct)
    {
        if (!SecureTokens.LooksValid(token)) throw new NotFoundException("Invitation");
        var hash = SecureTokens.Hash(token);
        return await db.WorkspaceInvitations.AsNoTracking().FirstOrDefaultAsync(i => i.TokenHash == hash, ct)
               ?? throw new NotFoundException("Invitation");
    }

    private async Task<WorkspaceInvitation> FindMineAsync(Guid invitationId, CancellationToken ct)
    {
        var normalized = await MyNormalizedEmailAsync(ct);
        return await db.WorkspaceInvitations.AsNoTracking()
                   .FirstOrDefaultAsync(i => i.Id == invitationId && i.EmailNormalized == normalized, ct)
               ?? throw new NotFoundException("Invitation");
    }

    private async Task SendAsync(WorkspaceInvitation inv, string token, string workspaceName, CancellationToken ct)
    {
        var inviter = await db.Users.Where(u => u.Id == currentUser.UserId).Select(u => u.FullName).FirstAsync(ct);
        await email.SendAsync(EmailTemplates.WorkspaceInvitation(inv.Email, inviter, workspaceName, inv.Role.ToString(),
            links.AcceptWorkspaceInvitation(token), inv.ExpiresAt), ct);
    }

    private async Task<InvitationDto> LoadDtoAsync(Guid id, CancellationToken ct)
    {
        var now = Now;
        return await db.WorkspaceInvitations.AsNoTracking().Where(i => i.Id == id)
            .Select(i => new InvitationDto(i.Id, i.Email, i.Role,
                i.Status == InvitationStatus.Pending && i.ExpiresAt <= now ? InvitationStatus.Expired : i.Status,
                i.ExpiresAt, i.CreatedAt,
                db.Users.Where(u => u.Id == i.InvitedById).Select(u => u.FullName).FirstOrDefault() ?? "",
                i.LastSentAt, i.SendCount))
            .FirstAsync(ct);
    }
}
