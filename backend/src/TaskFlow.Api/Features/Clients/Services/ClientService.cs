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
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

/// <summary>
/// Workspace-scoped client management. Granting a client access NEVER creates workspace or project membership;
/// portal visibility is decided solely by ClientUser + active ClientProjectAccess (see ClientAccessService).
/// </summary>
public sealed class ClientService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IAccessService access,
    IActivityLogger activity,
    INotificationDispatcher notifications,
    IEmailService email,
    LinkBuilder links,
    IOptions<InvitationSettings> settings,
    ISecurityAuditService audit,
    TimeProvider clock) : IClientService
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task<PagedResult<ClientSummaryDto>> ListAsync(ClientListQuery query, CancellationToken ct)
    {
        var wsId = query.WorkspaceId!.Value;
        await access.RequireWorkspaceAsync(wsId, WorkspaceAction.ViewClients, ct);
        var q = db.Clients.AsNoTracking().Where(c => c.WorkspaceId == wsId);
        q = query.Status is { } st ? q.Where(c => c.Status == st) : q.Where(c => c.Status == ClientStatus.Active);
        if (query.SearchTerm is { } s)
            q = q.Where(c => c.DisplayName.Contains(s) || (c.CompanyName != null && c.CompanyName.Contains(s)) || (c.ContactEmail != null && c.ContactEmail.Contains(s)));
        var ordered = (query.SortBy?.ToLowerInvariant()) switch
        {
            "createdat" => q.OrderByDir(c => c.CreatedAt, query.Descending),
            "updatedat" => q.OrderByDir(c => c.UpdatedAt, query.Descending),
            _ => q.OrderByDir(c => c.DisplayName, query.Descending)
        };
        return await ordered.ThenBy(c => c.Id)
            .Select(c => new ClientSummaryDto(c.Id, c.WorkspaceId, c.DisplayName, c.CompanyName, c.ContactEmail, c.Phone, c.Status,
                db.ClientProjectAccesses.Count(a => a.ClientId == c.Id && a.Status == ClientAccessStatus.Active),
                db.ClientUsers.Count(u => u.ClientId == c.Id), c.CreatedAt, c.UpdatedAt))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<ClientDetailDto> CreateAsync(CreateClientRequest r, CancellationToken ct)
    {
        var wsId = r.WorkspaceId!.Value;
        await access.RequireWorkspaceAsync(wsId, WorkspaceAction.ManageClients, ct, requireActive: true);
        var contactEmail = TextNormalizer.CleanOptional(r.ContactEmail);
        var client = new Client
        {
            Id = Guid.CreateVersion7(), WorkspaceId = wsId, DisplayName = r.DisplayName.Trim(),
            CompanyName = TextNormalizer.CleanOptional(r.CompanyName), ContactEmail = contactEmail,
            ContactEmailNormalized = contactEmail is null ? null : TextNormalizer.NormalizeEmail(contactEmail),
            Phone = TextNormalizer.CleanOptional(r.Phone), Notes = TextNormalizer.CleanOptional(r.Notes),
            CreatedById = currentUser.UserId, CreatedAt = Now
        };
        db.Clients.Add(client);
        activity.Log(wsId, null, null, "client.created", $"Added client \"{client.DisplayName}\"");
        await db.SaveChangesAsync(ct);
        return await GetAsync(client.Id, ct);
    }

    public async Task<ClientDetailDto> GetAsync(Guid id, CancellationToken ct)
    {
        var (client, acc) = await LoadAsync(id, WorkspaceAction.ViewClients, ct);
        var canManage = acc.Can(WorkspaceAction.ManageClients) && !acc.IsArchived;
        var contacts = await db.ClientContacts.AsNoTracking().Where(c => c.ClientId == id).OrderByDescending(c => c.IsPrimary).ThenBy(c => c.FullName)
            .Select(c => new ClientContactDto(c.Id, c.FullName, c.Email, c.Phone, c.Title, c.IsPrimary)).ToListAsync(ct);
        var users = await db.ClientUsers.AsNoTracking().Where(u => u.ClientId == id).OrderBy(u => u.User!.FullName)
            .Select(u => new ClientPortalUserDto(u.UserId, u.User!.FullName, u.User.Email!, u.AddedAt)).ToListAsync(ct);
        var projects = await ProjectAccessQuery(id).ToListAsync(ct);
        var now = Now;
        var invitations = canManage
            ? await db.ClientInvitations.AsNoTracking().Where(i => i.ClientId == id && i.Status == InvitationStatus.Pending && i.ExpiresAt > now)
                .OrderByDescending(i => i.CreatedAt).Select(i => new ClientInvitationDto(i.Id, i.Email, i.Status, i.ExpiresAt, i.CreatedAt)).ToListAsync(ct)
            : [];
        return new ClientDetailDto(client.Id, client.WorkspaceId, client.DisplayName, client.CompanyName, client.ContactEmail, client.Phone,
            client.Notes, client.Status, client.CreatedAt, client.UpdatedAt, canManage, contacts, users, projects, invitations);
    }

    public async Task<ClientDetailDto> UpdateAsync(Guid id, UpdateClientRequest r, CancellationToken ct)
    {
        var (_, acc) = await LoadAsync(id, WorkspaceAction.ManageClients, ct, requireActive: true);
        var client = await db.Clients.FirstAsync(c => c.Id == id, ct);
        if (r.DisplayName is not null) client.DisplayName = r.DisplayName.Trim();
        if (r.CompanyName is not null) client.CompanyName = TextNormalizer.CleanOptional(r.CompanyName);
        if (r.ContactEmail is not null)
        {
            client.ContactEmail = TextNormalizer.CleanOptional(r.ContactEmail);
            client.ContactEmailNormalized = client.ContactEmail is null ? null : TextNormalizer.NormalizeEmail(client.ContactEmail);
        }
        if (r.Phone is not null) client.Phone = TextNormalizer.CleanOptional(r.Phone);
        if (r.Notes is not null) client.Notes = TextNormalizer.CleanOptional(r.Notes);
        if (r.Status is { } st && st != client.Status)
        {
            // Archiving a client immediately removes portal visibility (portal queries require Status = Active).
            client.Status = st;
            activity.Log(acc.WorkspaceId, null, null, "client.status_changed", $"Client \"{client.DisplayName}\" is now {st}");
        }
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    // ------------------------------------------------------------ contacts

    public async Task<ClientContactDto> AddContactAsync(Guid id, ClientContactRequest r, CancellationToken ct)
    {
        await LoadAsync(id, WorkspaceAction.ManageClients, ct, requireActive: true);
        if (await db.ClientContacts.CountAsync(c => c.ClientId == id, ct) >= 50)
            throw new BusinessRuleException("A client can have at most 50 contacts.", "too_many_contacts");
        if (r.IsPrimary) await db.ClientContacts.Where(c => c.ClientId == id && c.IsPrimary).ExecuteUpdateAsync(s => s.SetProperty(c => c.IsPrimary, false), ct);
        var contact = new ClientContact
        {
            Id = Guid.CreateVersion7(), ClientId = id, FullName = r.FullName.Trim(), Email = TextNormalizer.CleanOptional(r.Email),
            Phone = TextNormalizer.CleanOptional(r.Phone), Title = TextNormalizer.CleanOptional(r.Title), IsPrimary = r.IsPrimary, CreatedAt = Now
        };
        db.ClientContacts.Add(contact);
        await db.SaveChangesAsync(ct);
        return new ClientContactDto(contact.Id, contact.FullName, contact.Email, contact.Phone, contact.Title, contact.IsPrimary);
    }

    public async Task<ClientContactDto> UpdateContactAsync(Guid id, Guid contactId, ClientContactRequest r, CancellationToken ct)
    {
        await LoadAsync(id, WorkspaceAction.ManageClients, ct, requireActive: true);
        var contact = await db.ClientContacts.FirstOrDefaultAsync(c => c.Id == contactId && c.ClientId == id, ct) ?? throw new NotFoundException("Contact");
        if (r.IsPrimary && !contact.IsPrimary)
            await db.ClientContacts.Where(c => c.ClientId == id && c.IsPrimary).ExecuteUpdateAsync(s => s.SetProperty(c => c.IsPrimary, false), ct);
        contact.FullName = r.FullName.Trim();
        contact.Email = TextNormalizer.CleanOptional(r.Email);
        contact.Phone = TextNormalizer.CleanOptional(r.Phone);
        contact.Title = TextNormalizer.CleanOptional(r.Title);
        contact.IsPrimary = r.IsPrimary;
        await db.SaveChangesAsync(ct);
        return new ClientContactDto(contact.Id, contact.FullName, contact.Email, contact.Phone, contact.Title, contact.IsPrimary);
    }

    public async Task DeleteContactAsync(Guid id, Guid contactId, CancellationToken ct)
    {
        await LoadAsync(id, WorkspaceAction.ManageClients, ct, requireActive: true);
        var deleted = await db.ClientContacts.Where(c => c.Id == contactId && c.ClientId == id).ExecuteDeleteAsync(ct);
        if (deleted == 0) throw new NotFoundException("Contact");
    }

    // ------------------------------------------------------------ portal users & invitations

    public async Task<ClientInvitationDto> InviteAsync(Guid id, InviteClientUserRequest r, CancellationToken ct)
    {
        var (client, acc) = await LoadAsync(id, WorkspaceAction.ManageClients, ct, requireActive: true);
        if (client.Status != ClientStatus.Active) throw new ConflictException("The client is archived.", "client_archived");
        var address = r.Email.Trim();
        var normalized = TextNormalizer.NormalizeEmail(address);

        if (await db.ClientUsers.AnyAsync(u => u.ClientId == id && u.User!.NormalizedEmail == normalized, ct))
            throw new ConflictException("This person already has portal access for this client.", "already_client_user");

        var now = Now;
        await db.ClientInvitations.Where(i => i.ClientId == id && i.EmailNormalized == normalized && i.Status == InvitationStatus.Pending)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.Status, InvitationStatus.Revoked).SetProperty(i => i.RespondedAt, now), ct); // resend semantics

        var expiryDays = r.ExpiryDays ?? settings.Value.ClientInvitationDays;
        var token = SecureTokens.Create();
        var inv = new ClientInvitation
        {
            Id = Guid.CreateVersion7(), ClientId = id, Email = address, EmailNormalized = normalized, TokenHash = SecureTokens.Hash(token),
            ExpiresAt = now.AddDays(expiryDays), InvitedById = currentUser.UserId, CreatedAt = now
        };
        db.ClientInvitations.Add(inv);
        var existingUser = await db.Users.Where(u => u.NormalizedEmail == normalized).Select(u => (Guid?)u.Id).FirstOrDefaultAsync(ct);
        var wsName = await db.Workspaces.Where(w => w.Id == acc.WorkspaceId).Select(w => w.Name).FirstAsync(ct);
        if (existingUser is { } uid)
            await notifications.NotifyAsync([uid], NotificationType.ClientInvitation, "Client portal invitation",
                $"{wsName} invited you to its client portal.", "client-invitation", inv.Id, ct);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (DbExceptionClassifier.IsUniqueViolation(ex))
        {
            throw new ConflictException("An invitation for this e-mail is already pending.", "invitation_pending");
        }
        await email.SendAsync(EmailTemplates.ClientInvitation(address, wsName, client.DisplayName, links.AcceptClientInvitation(token), inv.ExpiresAt), ct);
        await audit.RecordAsync("client.invitation.created", "Success", workspaceId: acc.WorkspaceId, actorUserId: currentUser.UserId, email: address, details: new { clientId = id, inv.Id }, ct: ct);
        return new ClientInvitationDto(inv.Id, inv.Email, inv.Status, inv.ExpiresAt, inv.CreatedAt);
    }

    public async Task RevokeInvitationAsync(Guid id, Guid invitationId, CancellationToken ct)
    {
        var (client, acc) = await LoadAsync(id, WorkspaceAction.ManageClients, ct);
        var updated = await db.ClientInvitations.Where(i => i.Id == invitationId && i.ClientId == id && i.Status == InvitationStatus.Pending)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.Status, InvitationStatus.Revoked).SetProperty(i => i.RespondedAt, Now), ct);
        if (updated == 0)
        {
            if (!await db.ClientInvitations.AnyAsync(i => i.Id == invitationId && i.ClientId == id, ct)) throw new NotFoundException("Invitation");
            throw new ConflictException("Only pending invitations can be revoked.", "invitation_not_pending");
        }
        await audit.RecordAsync("client.invitation.revoked", "Success", workspaceId: acc.WorkspaceId, actorUserId: currentUser.UserId, details: new { clientId = id, invitationId }, ct: ct);
    }

    public async Task<ClientInvitationPreviewDto> PreviewInvitationAsync(string token, CancellationToken ct)
    {
        var inv = await FindInvitationAsync(token, ct);
        var info = await db.Clients.AsNoTracking().Where(c => c.Id == inv.ClientId).Select(c => new { c.DisplayName, WorkspaceName = c.Workspace!.Name }).FirstAsync(ct);
        var status = inv.Status == InvitationStatus.Pending && inv.ExpiresAt <= Now ? InvitationStatus.Expired : inv.Status;
        return new ClientInvitationPreviewDto(info.WorkspaceName, info.DisplayName, TextNormalizer.MaskEmail(inv.Email), status, inv.ExpiresAt);
    }

    public async Task<AcceptClientInvitationResultDto> AcceptInvitationAsync(string token, CancellationToken ct)
    {
        var inv = await FindInvitationAsync(token, ct);
        await EnsureRespondableAsync(inv, ct);
        var me = currentUser.UserId;
        var now = Now;

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var updated = await db.ClientInvitations
            .Where(i => i.Id == inv.Id && i.Status == InvitationStatus.Pending && i.ExpiresAt > now)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.Status, InvitationStatus.Accepted).SetProperty(i => i.AcceptedById, me).SetProperty(i => i.RespondedAt, now), ct);
        if (updated == 0) throw new ConflictException("This invitation has already been used.", "invitation_used");
        if (!await db.ClientUsers.AnyAsync(u => u.ClientId == inv.ClientId && u.UserId == me, ct))
        {
            db.ClientUsers.Add(new ClientUser { ClientId = inv.ClientId, UserId = me, AddedAt = now });
            await db.SaveChangesAsync(ct);
        }
        await tx.CommitAsync(ct);
        await audit.RecordAsync("client.invitation.accepted", "Success", actorUserId: me, email: inv.Email, details: new { inv.ClientId, inv.Id }, ct: ct);

        var info = await db.Clients.AsNoTracking().Where(c => c.Id == inv.ClientId).Select(c => new { c.DisplayName, WorkspaceName = c.Workspace!.Name }).FirstAsync(ct);
        return new AcceptClientInvitationResultDto(inv.ClientId, info.DisplayName, info.WorkspaceName);
    }

    public async Task RejectInvitationAsync(string token, CancellationToken ct)
    {
        var inv = await FindInvitationAsync(token, ct);
        await EnsureRespondableAsync(inv, ct);
        var updated = await db.ClientInvitations.Where(i => i.Id == inv.Id && i.Status == InvitationStatus.Pending)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.Status, InvitationStatus.Rejected).SetProperty(i => i.RespondedAt, Now), ct);
        if (updated == 0) throw new ConflictException("This invitation has already been used.", "invitation_used");
    }

    public async Task RemovePortalUserAsync(Guid id, Guid userId, CancellationToken ct)
    {
        await LoadAsync(id, WorkspaceAction.ManageClients, ct);
        var deleted = await db.ClientUsers.Where(u => u.ClientId == id && u.UserId == userId).ExecuteDeleteAsync(ct);
        if (deleted == 0) throw new NotFoundException("Portal user");
    }

    // ------------------------------------------------------------ project grants

    public async Task<IReadOnlyList<ClientProjectAccessDto>> ListProjectAccessAsync(Guid id, CancellationToken ct)
    {
        await LoadAsync(id, WorkspaceAction.ViewClients, ct);
        return await ProjectAccessQuery(id).ToListAsync(ct);
    }

    public async Task<ClientProjectAccessDto> GrantProjectAccessAsync(Guid id, Guid projectId, CancellationToken ct)
    {
        var (client, acc) = await LoadAsync(id, WorkspaceAction.ManageClients, ct, requireActive: true);
        if (client.Status != ClientStatus.Active) throw new ConflictException("The client is archived.", "client_archived");
        var project = await db.Projects.AsNoTracking().Where(p => p.Id == projectId).Select(p => new { p.WorkspaceId, p.Name, p.IsArchived }).FirstOrDefaultAsync(ct);
        // A project of another workspace is reported as missing (no cross-tenant existence leak).
        if (project is null || project.WorkspaceId != client.WorkspaceId) throw new NotFoundException("Project");
        if (project.IsArchived) throw new ConflictException("The project is archived.", "project_archived");
        if (await db.ClientProjectAccesses.AnyAsync(a => a.ClientId == id && a.ProjectId == projectId && a.Status == ClientAccessStatus.Active, ct))
            throw new ConflictException("The client already has access to this project.", "already_granted");

        var grant = new ClientProjectAccess
        {
            Id = Guid.CreateVersion7(), WorkspaceId = client.WorkspaceId, ClientId = id, ProjectId = projectId,
            Status = ClientAccessStatus.Active, GrantedById = currentUser.UserId, GrantedAt = Now
        };
        db.ClientProjectAccesses.Add(grant);
        activity.Log(acc.WorkspaceId, projectId, null, ActivityTypes.ClientAccessGranted, $"Shared project with client \"{client.DisplayName}\"", new { clientId = id });
        var clientUsers = await db.ClientUsers.Where(u => u.ClientId == id).Select(u => u.UserId).ToListAsync(ct);
        await notifications.NotifyAsync(clientUsers, NotificationType.ProjectMembership, "New shared project",
            $"\"{project.Name}\" is now available in your client portal.", "portal-project", projectId, ct);
        try
        {
            await db.SaveChangesAsync(ct);
            await audit.RecordAsync("client.access.granted", "Success", workspaceId: acc.WorkspaceId, actorUserId: currentUser.UserId, details: new { clientId = id, projectId }, ct: ct);
        }
        catch (DbUpdateException ex) when (DbExceptionClassifier.IsUniqueViolation(ex))
        {
            throw new ConflictException("The client already has access to this project.", "already_granted");
        }
        return await ProjectAccessQuery(id, grant.Id).FirstAsync(ct);
    }

    public async Task RevokeProjectAccessAsync(Guid id, Guid projectId, CancellationToken ct)
    {
        var (client, acc) = await LoadAsync(id, WorkspaceAction.ManageClients, ct);
        var grant = await db.ClientProjectAccesses.FirstOrDefaultAsync(a => a.ClientId == id && a.ProjectId == projectId && a.Status == ClientAccessStatus.Active, ct)
                    ?? throw new NotFoundException("Project access");
        // Takes effect on the very next request: every portal query checks for an ACTIVE grant.
        grant.Status = ClientAccessStatus.Revoked;
        grant.RevokedAt = Now;
        grant.RevokedById = currentUser.UserId;
        activity.Log(acc.WorkspaceId, projectId, null, ActivityTypes.ClientAccessRevoked, $"Revoked client \"{client.DisplayName}\" access", new { clientId = id });
        await db.SaveChangesAsync(ct);
        await audit.RecordAsync("client.access.revoked", "Success", workspaceId: acc.WorkspaceId, actorUserId: currentUser.UserId, details: new { clientId = id, projectId }, ct: ct);
    }

    // ------------------------------------------------------------ helpers

    private IQueryable<ClientProjectAccessDto> ProjectAccessQuery(Guid clientId, Guid? grantId = null) =>
        db.ClientProjectAccesses.AsNoTracking().Where(a => a.ClientId == clientId && (grantId == null || a.Id == grantId))
            .OrderBy(a => a.Status).ThenByDescending(a => a.GrantedAt)
            .Select(a => new ClientProjectAccessDto(a.Id, a.ProjectId, a.Project!.Name, a.Status, a.GrantedAt,
                db.Users.Where(u => u.Id == a.GrantedById).Select(u => u.FullName).FirstOrDefault() ?? "", a.RevokedAt));

    private async Task<(Client Client, WorkspaceAccess Access)> LoadAsync(Guid id, WorkspaceAction action, CancellationToken ct, bool requireActive = false)
    {
        var client = await db.Clients.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct) ?? throw new NotFoundException("Client");
        var acc = await access.RequireWorkspaceAsync(client.WorkspaceId, action, ct, requireActive);
        return (client, acc);
    }

    private async Task<ClientInvitation> FindInvitationAsync(string token, CancellationToken ct)
    {
        if (!SecureTokens.LooksValid(token)) throw new NotFoundException("Invitation");
        var hash = SecureTokens.Hash(token);
        return await db.ClientInvitations.AsNoTracking().FirstOrDefaultAsync(i => i.TokenHash == hash, ct) ?? throw new NotFoundException("Invitation");
    }

    private async Task EnsureRespondableAsync(ClientInvitation inv, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var user = await db.Users.AsNoTracking().Where(u => u.Id == me).Select(u => new { u.NormalizedEmail, u.EmailConfirmed }).FirstAsync(ct);
        if (!user.EmailConfirmed) throw new ForbiddenException("Confirm your e-mail address before accepting invitations.", "email_not_confirmed");
        if (user.NormalizedEmail != inv.EmailNormalized)
            throw new ForbiddenException("This invitation was sent to a different e-mail address.", "invitation_email_mismatch");
        switch (inv.Status)
        {
            case InvitationStatus.Accepted or InvitationStatus.Rejected:
                throw new ConflictException("This invitation has already been used.", "invitation_used");
            case InvitationStatus.Revoked:
                throw new ConflictException("This invitation was revoked.", "invitation_revoked");
            case InvitationStatus.Expired:
                throw new ConflictException("This invitation has expired.", "invitation_expired");
        }
        if (inv.ExpiresAt <= Now)
        {
            await db.ClientInvitations.Where(i => i.Id == inv.Id && i.Status == InvitationStatus.Pending)
                .ExecuteUpdateAsync(s => s.SetProperty(i => i.Status, InvitationStatus.Expired), ct);
            throw new ConflictException("This invitation has expired.", "invitation_expired");
        }
    }
}
