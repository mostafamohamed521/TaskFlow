using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Infrastructure.Security;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Workspaces;

public sealed class WorkspaceService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IAccessService access,
    IActivityLogger activity,
    INotificationDispatcher notifications,
    IFileStorageService storage,
    UserManager<ApplicationUser> userManager,
    IStepUpAuthService stepUp,
    ISecurityAuditService audit,
    TimeProvider clock) : IWorkspaceService
{
    public async Task<PagedResult<WorkspaceSummaryDto>> ListAsync(WorkspaceListQuery query, CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var archived = query.Archived == true;
        var q = db.WorkspaceMembers.AsNoTracking()
            .Where(m => m.UserId == userId && m.Workspace!.IsArchived == archived);
        if (query.Type is { } type) q = q.Where(m => m.Workspace!.Type == type);
        if (query.SearchTerm is { } s) q = q.Where(m => m.Workspace!.Name.Contains(s) || (m.Workspace.Description != null && m.Workspace.Description.Contains(s)));

        var ordered = (query.SortBy?.ToLowerInvariant()) switch
        {
            "createdat" => q.OrderByDir(m => m.Workspace!.CreatedAt, query.Descending),
            "updatedat" => q.OrderByDir(m => m.Workspace!.UpdatedAt, query.Descending),
            "joinedat" => q.OrderByDir(m => m.JoinedAt, query.Descending),
            _ => q.OrderByDir(m => m.Workspace!.Name, query.Descending)
        };

        var page = await ordered.ThenBy(m => m.WorkspaceId)
            .Select(m => new
            {
                m.WorkspaceId, m.Workspace!.Name, m.Workspace.Slug, m.Workspace.Type, m.Workspace.Description,
                HasIcon = m.Workspace.IconStorageKey != null,
                m.Workspace.TimeZone, m.Workspace.Currency, m.Workspace.IsArchived, m.Role,
                Members = db.WorkspaceMembers.Count(x => x.WorkspaceId == m.WorkspaceId),
                Projects = db.Projects.Count(p => p.WorkspaceId == m.WorkspaceId && !p.IsArchived &&
                    (m.Role == WorkspaceRole.Owner || m.Role == WorkspaceRole.Admin || p.Visibility == ProjectVisibility.Workspace || p.Members.Any(pm => pm.UserId == userId))),
                m.Workspace.CreatedAt, m.Workspace.UpdatedAt
            })
            .ToPagedResultAsync(query, ct);

        return page.Map(x => new WorkspaceSummaryDto(x.WorkspaceId, x.Name, x.Slug, x.Type, x.Description,
            x.HasIcon ? $"/api/v1/workspaces/{x.WorkspaceId}/icon" : null, x.TimeZone, x.Currency, x.IsArchived, x.Role,
            x.Members, x.Projects, x.CreatedAt, x.UpdatedAt));
    }

    public async Task<WorkspaceDetailDto> CreateAsync(CreateWorkspaceRequest r, CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var now = clock.GetUtcNow().UtcDateTime;
        var workspace = new Workspace
        {
            Id = Guid.CreateVersion7(),
            OwnerId = userId,
            Name = r.Name.Trim(),
            Slug = $"{TextNormalizer.Slugify(r.Name)}-{SecureTokens.Create(4).ToLowerInvariant().Replace("-", "x").Replace("_", "y")}",
            Type = r.Type ?? WorkspaceType.Team,
            Description = TextNormalizer.CleanOptional(r.Description),
            TimeZone = r.TimeZone ?? "UTC",
            Currency = r.Currency ?? "USD",
            CreatedAt = now
        };
        db.Workspaces.Add(workspace);
        db.WorkspaceMembers.Add(new WorkspaceMember
        {
            Id = Guid.CreateVersion7(), WorkspaceId = workspace.Id, UserId = userId, Role = WorkspaceRole.Owner, JoinedAt = now
        });
        activity.Log(workspace.Id, null, null, ActivityTypes.WorkspaceCreated, $"Created workspace \"{workspace.Name}\"");
        // Single SaveChanges => workspace + owner membership + activity are committed atomically.
        await db.SaveChangesAsync(ct);
        return await GetAsync(workspace.Id, ct);
    }

    public async Task<WorkspaceDetailDto> GetAsync(Guid id, CancellationToken ct)
    {
        var acc = await access.RequireWorkspaceAsync(id, WorkspaceAction.View, ct);
        return await LoadDetailAsync(id, acc.Role, ct);
    }

    public async Task<WorkspaceDetailDto> UpdateAsync(Guid id, UpdateWorkspaceRequest r, CancellationToken ct)
    {
        var acc = await access.RequireWorkspaceAsync(id, WorkspaceAction.EditSettings, ct, requireActive: true);
        var ws = await db.Workspaces.FirstAsync(w => w.Id == id, ct);
        db.ApplyClientRowVersion(ws, r.RowVersion);
        var changes = new List<string>();
        if (r.Name is not null && r.Name.Trim() != ws.Name) { ws.Name = r.Name.Trim(); changes.Add("name"); }
        if (r.Type is { } type && type != ws.Type) { ws.Type = type; changes.Add("type"); }
        if (r.Description is not null) { ws.Description = TextNormalizer.CleanOptional(r.Description); changes.Add("description"); }
        if (r.TimeZone is not null && r.TimeZone != ws.TimeZone) { ws.TimeZone = r.TimeZone; changes.Add("timeZone"); }
        if (r.Currency is not null && r.Currency != ws.Currency) { ws.Currency = r.Currency; changes.Add("currency"); }
        if (r.RequireTwoFactorForAdmins is { } req2fa && req2fa != ws.RequireTwoFactorForAdmins)
        {
            if (req2fa)
            {
                var actor = await userManager.FindByIdAsync(currentUser.UserId.ToString()) ?? throw new UnauthorizedAppException();
                if (!actor.TwoFactorEnabled)
                    throw new BusinessRuleException("Enable two-factor authentication on your own account before enforcing it for workspace admins.", "two_factor_not_enabled");
            }
            ws.RequireTwoFactorForAdmins = req2fa;
            changes.Add("requireTwoFactorForAdmins");
        }
        if (changes.Count > 0)
        {
            activity.Log(id, null, null, ActivityTypes.WorkspaceUpdated, $"Updated workspace settings ({string.Join(", ", changes)})", new { changes });
            await db.SaveChangesAsync(ct);
            if (changes.Contains("requireTwoFactorForAdmins"))
                await audit.RecordAsync("workspace.2fa_policy.changed", "Success", workspaceId: id, actorUserId: currentUser.UserId, details: new { ws.RequireTwoFactorForAdmins }, ct: ct);
        }
        return await LoadDetailAsync(id, acc.Role, ct);
    }

    public async Task<WorkspaceDetailDto> ArchiveAsync(Guid id, CancellationToken ct)
    {
        var acc = await access.RequireWorkspaceAsync(id, WorkspaceAction.Archive, ct);
        var ws = await db.Workspaces.FirstAsync(w => w.Id == id, ct);
        if (ws.IsArchived) throw new ConflictException("The workspace is already archived.", "already_archived");
        ws.IsArchived = true;
        ws.ArchivedAt = clock.GetUtcNow().UtcDateTime;
        activity.Log(id, null, null, ActivityTypes.WorkspaceArchived, "Archived the workspace");
        // Children (projects, tasks, time) are preserved untouched; the workspace becomes read-only.
        await db.SaveChangesAsync(ct);
        return await LoadDetailAsync(id, acc.Role, ct);
    }

    public async Task<WorkspaceDetailDto> RestoreAsync(Guid id, CancellationToken ct)
    {
        var acc = await access.RequireWorkspaceAsync(id, WorkspaceAction.Archive, ct);
        var ws = await db.Workspaces.FirstAsync(w => w.Id == id, ct);
        if (!ws.IsArchived) throw new ConflictException("The workspace is not archived.", "not_archived");
        ws.IsArchived = false;
        ws.ArchivedAt = null;
        activity.Log(id, null, null, ActivityTypes.WorkspaceRestored, "Restored the workspace");
        await db.SaveChangesAsync(ct);
        return await LoadDetailAsync(id, acc.Role, ct);
    }

    public async Task<WorkspaceOverviewDto> GetOverviewAsync(Guid id, CancellationToken ct)
    {
        var acc = await access.RequireWorkspaceAsync(id, WorkspaceAction.View, ct);
        var detail = await LoadDetailAsync(id, acc.Role, ct);
        var userId = currentUser.UserId;
        var today = clock.TodayUtc();

        var visible = access.VisibleProjects(userId).Where(p => p.WorkspaceId == id);
        var projectsTotal = await visible.CountAsync(ct);
        var projectsActive = await visible.CountAsync(p => !p.IsArchived && p.Status == ProjectStatus.Active, ct);
        var projectsArchived = await visible.CountAsync(p => p.IsArchived, ct);

        var tasks = db.Tasks.Where(t => !t.IsArchived && visible.Any(p => p.Id == t.ProjectId));
        var openTasks = await tasks.CountAsync(t => t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled, ct);
        var doneTasks = await tasks.CountAsync(t => t.Status == TaskItemStatus.Done, ct);
        var overdueTasks = await tasks.CountAsync(t => t.DueDate != null && t.DueDate < today && t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled, ct);

        var members = await db.WorkspaceMembers.CountAsync(m => m.WorkspaceId == id, ct);
        var clients = acc.Can(WorkspaceAction.ViewClients)
            ? await db.Clients.CountAsync(c => c.WorkspaceId == id && c.Status == Clients.ClientStatus.Active, ct)
            : 0;

        var recent = await VisibleActivity(id, userId).OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id).Take(15)
            .Select(a => new ActivityDto(a.Id, a.ActionType, a.Summary, a.ActorId, a.Actor!.FullName, a.ProjectId, a.TaskId, a.CreatedAt))
            .ToListAsync(ct);

        return new WorkspaceOverviewDto(detail,
            new WorkspaceCountsDto(projectsTotal, projectsActive, projectsArchived, members, openTasks, doneTasks, overdueTasks, clients),
            recent);
    }

    public async Task<PagedResult<ActivityDto>> GetActivityAsync(Guid id, PageQuery query, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(id, WorkspaceAction.View, ct);
        return await VisibleActivity(id, currentUser.UserId).OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id)
            .Select(a => new ActivityDto(a.Id, a.ActionType, a.Summary, a.ActorId, a.Actor!.FullName, a.ProjectId, a.TaskId, a.CreatedAt))
            .ToPagedResultAsync(query, ct);
    }

    /// <summary>Workspace-level events plus events of projects the user can see (private project activity is hidden).</summary>
    private IQueryable<ActivityLog> VisibleActivity(Guid workspaceId, Guid userId)
    {
        var visibleIds = access.VisibleProjects(userId).Where(p => p.WorkspaceId == workspaceId).Select(p => p.Id);
        return db.ActivityLogs.AsNoTracking()
            .Where(a => a.WorkspaceId == workspaceId && (a.ProjectId == null || visibleIds.Contains(a.ProjectId.Value)));
    }

    public async Task<PagedResult<WorkspaceMemberDto>> ListMembersAsync(Guid id, MemberListQuery query, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(id, WorkspaceAction.View, ct);
        var q = db.WorkspaceMembers.AsNoTracking().Where(m => m.WorkspaceId == id);
        if (query.Role is { } role) q = q.Where(m => m.Role == role);
        if (query.SearchTerm is { } s) q = q.Where(m => m.User!.FullName.Contains(s) || m.User.Email!.Contains(s));
        var ordered = (query.SortBy?.ToLowerInvariant()) switch
        {
            "joinedat" => q.OrderByDir(m => m.JoinedAt, query.Descending),
            "role" => q.OrderByDir(m => m.Role, query.Descending),
            _ => q.OrderByDir(m => m.User!.FullName, query.Descending)
        };
        var page = await ordered.ThenBy(m => m.UserId)
            .Select(m => new { m.UserId, m.User!.FullName, Email = m.User.Email!, HasAvatar = m.User.AvatarStorageKey != null, m.Role, m.JoinedAt })
            .ToPagedResultAsync(query, ct);
        return page.Map(m => new WorkspaceMemberDto(m.UserId, m.FullName, m.Email,
            m.HasAvatar ? $"/api/v1/users/{m.UserId}/avatar" : null, m.Role, m.JoinedAt, m.Role == WorkspaceRole.Owner));
    }

    public async Task<WorkspaceMemberDto> UpdateMemberRoleAsync(Guid id, Guid userId, UpdateMemberRoleRequest r, CancellationToken ct)
    {
        var acc = await access.RequireWorkspaceAsync(id, WorkspaceAction.ManageMembers, ct, requireActive: true);
        var newRole = r.Role!.Value;
        var member = await db.WorkspaceMembers.Include(m => m.User).FirstOrDefaultAsync(m => m.WorkspaceId == id && m.UserId == userId, ct)
                     ?? throw new NotFoundException("Member");

        if (member.Role == WorkspaceRole.Owner || newRole == WorkspaceRole.Owner)
            throw new BusinessRuleException("The owner role can only change through ownership transfer; a workspace must always keep its owner.", "last_owner");
        if (!PermissionRules.CanManageMember(acc.Role, member.Role) || !PermissionRules.CanGrantRole(acc.Role, newRole))
            throw new ForbiddenException("Your role cannot change this member to the requested role.");

        if (member.Role != newRole)
        {
            var old = member.Role;
            member.Role = newRole;
            activity.Log(id, null, null, ActivityTypes.MemberRoleChanged, $"Changed {member.User!.FullName}'s role from {old} to {newRole}", new { userId, old, newRole });
            await db.SaveChangesAsync(ct);
            await userManager.UpdateSecurityStampAsync(member.User!);
            await audit.RecordAsync("workspace.role.changed", "Success", workspaceId: id, actorUserId: currentUser.UserId, targetUserId: userId, details: new { oldRole = old.ToString(), newRole = newRole.ToString() }, ct: ct);
        }
        return new WorkspaceMemberDto(member.UserId, member.User!.FullName, member.User.Email!,
            member.User.AvatarStorageKey is null ? null : $"/api/v1/users/{member.UserId}/avatar", member.Role, member.JoinedAt, false);
    }

    public async Task RemoveMemberAsync(Guid id, Guid userId, CancellationToken ct)
    {
        var self = userId == currentUser.UserId;
        var acc = await access.RequireWorkspaceAsync(id, self ? WorkspaceAction.View : WorkspaceAction.ManageMembers, ct, requireActive: true);
        var member = await db.WorkspaceMembers.Include(m => m.User).FirstOrDefaultAsync(m => m.WorkspaceId == id && m.UserId == userId, ct)
                     ?? throw new NotFoundException("Member");

        if (member.Role == WorkspaceRole.Owner)
            throw new BusinessRuleException("The workspace owner cannot be removed. Transfer ownership first.", "last_owner");
        if (!self && !PermissionRules.CanManageMember(acc.Role, member.Role))
            throw new ForbiddenException("Your role cannot remove this member.");

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Remove project-level access and task assignments inside this workspace; history (comments, time) is kept.
        await db.ProjectMembers.Where(pm => pm.UserId == userId && pm.Project!.WorkspaceId == id).ExecuteDeleteAsync(ct);
        await db.TaskAssignees.IgnoreQueryFilters()
            .Where(a => a.UserId == userId && db.Tasks.IgnoreQueryFilters().Any(t => t.Id == a.TaskId && t.Project!.WorkspaceId == id))
            .ExecuteDeleteAsync(ct);
        await db.TimerStates.Where(t => t.UserId == userId && t.Project!.WorkspaceId == id).ExecuteDeleteAsync(ct);
        db.WorkspaceMembers.Remove(member);
        activity.Log(id, null, null, ActivityTypes.MemberRemoved, self ? $"{member.User!.FullName} left the workspace" : $"Removed {member.User!.FullName} from the workspace", new { userId });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        if (member.User is not null) await userManager.UpdateSecurityStampAsync(member.User);
        await audit.RecordAsync("workspace.member.removed", "Success", workspaceId: id, actorUserId: currentUser.UserId, targetUserId: userId, details: new { self }, ct: ct);
    }

    public async Task<WorkspaceDetailDto> TransferOwnershipAsync(Guid id, TransferOwnershipRequest r, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(id, WorkspaceAction.TransferOwnership, ct, requireActive: true);
        var currentOwnerId = currentUser.UserId;
        var currentOwnerUser = await userManager.FindByIdAsync(currentOwnerId.ToString()) ?? throw new UnauthorizedAppException();
        await stepUp.VerifyAsync(currentOwnerUser, r.CurrentPassword, r.TwoFactorCode, ct);

        var newOwnerId = r.NewOwnerUserId!.Value;
        if (newOwnerId == currentOwnerId) throw new ValidationAppException("newOwnerUserId", "You already own this workspace.");

        var ws = await db.Workspaces.FirstAsync(w => w.Id == id, ct);
        db.ApplyClientRowVersion(ws, r.RowVersion);
        var members = await db.WorkspaceMembers.Include(m => m.User)
            .Where(m => m.WorkspaceId == id && (m.UserId == newOwnerId || m.UserId == currentOwnerId)).ToListAsync(ct);
        var target = members.FirstOrDefault(m => m.UserId == newOwnerId)
                     ?? throw new BusinessRuleException("The new owner must already be a member of the workspace.", "not_a_member");
        var oldOwner = members.First(m => m.UserId == currentOwnerId);

        ws.OwnerId = newOwnerId;           // RowVersion on Workspace serializes concurrent transfers (409)
        target.Role = WorkspaceRole.Owner;
        oldOwner.Role = WorkspaceRole.Admin;
        activity.Log(id, null, null, ActivityTypes.OwnershipTransferred, $"Transferred ownership to {target.User!.FullName}", new { from = currentOwnerId, to = newOwnerId });
        await notifications.NotifyAsync([newOwnerId], NotificationType.OwnershipTransferred, "You are now the workspace owner",
            $"Ownership of \"{ws.Name}\" was transferred to you.", "workspace", id, ct);
        await db.SaveChangesAsync(ct);
        await userManager.UpdateSecurityStampAsync(currentOwnerUser);
        if (target.User is not null) await userManager.UpdateSecurityStampAsync(target.User);
        await audit.RecordAsync("workspace.ownership.transferred", "Success", workspaceId: id, actorUserId: currentOwnerId, targetUserId: newOwnerId, ct: ct);
        return await LoadDetailAsync(id, WorkspaceRole.Admin, ct);
    }

    public async Task<WorkspaceDetailDto> UploadIconAsync(Guid id, IFormFile file, CancellationToken ct)
    {
        var acc = await access.RequireWorkspaceAsync(id, WorkspaceAction.EditSettings, ct, requireActive: true);
        var ws = await db.Workspaces.FirstAsync(w => w.Id == id, ct);
        var stored = await storage.SaveAsync(file, FileCategory.WorkspaceIcon, ct);
        var old = ws.IconStorageKey;
        ws.IconStorageKey = stored.StorageKey;
        ws.IconContentType = stored.ContentType;
        await db.SaveChangesAsync(ct);
        if (old is not null) await storage.DeleteAsync(old, ct);
        return await LoadDetailAsync(id, acc.Role, ct);
    }

    public async Task DeleteIconAsync(Guid id, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(id, WorkspaceAction.EditSettings, ct, requireActive: true);
        var ws = await db.Workspaces.FirstAsync(w => w.Id == id, ct);
        if (ws.IconStorageKey is null) return;
        var old = ws.IconStorageKey;
        ws.IconStorageKey = null;
        ws.IconContentType = null;
        await db.SaveChangesAsync(ct);
        await storage.DeleteAsync(old, ct);
    }

    public async Task<(Stream Stream, string ContentType)> GetIconAsync(Guid id, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(id, WorkspaceAction.View, ct);
        var info = await db.Workspaces.AsNoTracking().Where(w => w.Id == id)
            .Select(w => new { w.IconStorageKey, w.IconContentType }).FirstAsync(ct);
        if (info.IconStorageKey is null) throw new NotFoundException("Icon");
        return (await storage.OpenReadAsync(info.IconStorageKey, ct), info.IconContentType ?? "application/octet-stream");
    }

    private async Task<WorkspaceDetailDto> LoadDetailAsync(Guid id, WorkspaceRole role, CancellationToken ct)
    {
        var w = await db.Workspaces.AsNoTracking().Where(x => x.Id == id)
            .Select(x => new { x, OwnerName = x.Owner!.FullName }).FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Workspace");
        var ws = w.x;
        return new WorkspaceDetailDto(ws.Id, ws.Name, ws.Slug, ws.Type, ws.Description,
            ws.IconStorageKey is null ? null : $"/api/v1/workspaces/{ws.Id}/icon",
            ws.TimeZone, ws.Currency, ws.IsArchived, ws.ArchivedAt, ws.OwnerId, w.OwnerName, role,
            PermissionRules.PermittedWorkspaceActions(role), ws.CreatedAt, ws.UpdatedAt, ws.RowVersion.ToToken(),
            ws.RequireTwoFactorForAdmins);
    }
}
