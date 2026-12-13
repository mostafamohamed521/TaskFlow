using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Common.Authorization;

public sealed record WorkspaceAccess(Guid WorkspaceId, Guid UserId, WorkspaceRole Role, bool IsArchived, Guid OwnerId)
{
    public bool Can(WorkspaceAction action) => PermissionRules.Can(Role, action);
}

public sealed record ProjectAccess(
    Guid ProjectId,
    Guid WorkspaceId,
    Guid UserId,
    WorkspaceRole WorkspaceRole,
    ProjectPermission Permission,
    ProjectVisibility Visibility,
    bool ProjectArchived,
    bool WorkspaceArchived)
{
    public bool IsWritable => !ProjectArchived && !WorkspaceArchived;
    public bool Has(ProjectPermission min) => Permission >= min;
}

/// <summary>
/// Resource-based authorization backed by SQL. The caller identity always comes from <see cref="ICurrentUser"/>.
/// Missing resources AND resources in tenants the caller does not belong to both yield 404 (no existence leak);
/// insufficient rights on a visible resource yield 403.
/// </summary>
public interface IAccessService
{
    Task<WorkspaceAccess> RequireWorkspaceAsync(Guid workspaceId, WorkspaceAction action, CancellationToken ct, bool requireActive = false);
    Task<WorkspaceRole?> GetWorkspaceRoleAsync(Guid workspaceId, Guid userId, CancellationToken ct);
    Task<ProjectAccess> RequireProjectAsync(Guid projectId, ProjectPermission minimum, CancellationToken ct, bool requireWritable = false);
    Task<ProjectAccess?> TryGetProjectAccessAsync(Guid projectId, Guid userId, CancellationToken ct);
    Task<(TaskItem Task, ProjectAccess Access)> RequireTaskAsync(Guid taskId, ProjectPermission minimum, CancellationToken ct, bool requireWritable = false, bool tracking = false);

    /// <summary>Projects the user may view (SQL-translatable; compose further filters on it).</summary>
    IQueryable<Project> VisibleProjects(Guid userId);

    /// <summary>Workspaces the user is a member of.</summary>
    IQueryable<Guid> MemberWorkspaceIds(Guid userId);
}

public sealed class AccessService(TaskFlowDbContext db, ICurrentUser currentUser) : IAccessService
{
    public async Task<WorkspaceAccess> RequireWorkspaceAsync(Guid workspaceId, WorkspaceAction action, CancellationToken ct, bool requireActive = false)
    {
        var userId = currentUser.UserId;
        var row = await db.WorkspaceMembers.AsNoTracking()
            .Where(m => m.WorkspaceId == workspaceId && m.UserId == userId)
            .Select(m => new { m.Role, m.Workspace!.IsArchived, m.Workspace.OwnerId, m.Workspace.RequireTwoFactorForAdmins, m.User!.TwoFactorEnabled })
            .FirstOrDefaultAsync(ct);

        if (row is null) throw new NotFoundException("Workspace");
        if (row.RequireTwoFactorForAdmins && row.Role is WorkspaceRole.Owner or WorkspaceRole.Admin && !row.TwoFactorEnabled)
            throw new ForbiddenException("Two-factor authentication is required by workspace policy. Enable 2FA in security settings.", "two_factor_required");
        var access = new WorkspaceAccess(workspaceId, userId, row.Role, row.IsArchived, row.OwnerId);
        if (!access.Can(action)) throw new ForbiddenException();
        if (requireActive && row.IsArchived)
            throw new ConflictException("The workspace is archived. Restore it before making changes.", "workspace_archived");
        return access;
    }

    public Task<WorkspaceRole?> GetWorkspaceRoleAsync(Guid workspaceId, Guid userId, CancellationToken ct) =>
        db.WorkspaceMembers.AsNoTracking()
            .Where(m => m.WorkspaceId == workspaceId && m.UserId == userId)
            .Select(m => (WorkspaceRole?)m.Role)
            .FirstOrDefaultAsync(ct);

    public async Task<ProjectAccess?> TryGetProjectAccessAsync(Guid projectId, Guid userId, CancellationToken ct)
    {
        var row = await db.Projects.AsNoTracking()
            .Where(p => p.Id == projectId)
            .Select(p => new
            {
                p.WorkspaceId,
                p.Visibility,
                p.IsArchived,
                WorkspaceArchived = p.Workspace!.IsArchived,
                p.Workspace.RequireTwoFactorForAdmins,
                Role = db.WorkspaceMembers
                    .Where(m => m.WorkspaceId == p.WorkspaceId && m.UserId == userId)
                    .Select(m => (WorkspaceRole?)m.Role).FirstOrDefault(),
                TwoFactorEnabled = db.Users.Where(u => u.Id == userId).Select(u => u.TwoFactorEnabled).FirstOrDefault(),
                AccessLevel = p.Members
                    .Where(m => m.UserId == userId)
                    .Select(m => (ProjectAccessLevel?)m.AccessLevel).FirstOrDefault()
            })
            .FirstOrDefaultAsync(ct);

        if (row is null || row.Role is null) return null;
        if (row.RequireTwoFactorForAdmins && row.Role is WorkspaceRole.Owner or WorkspaceRole.Admin && !row.TwoFactorEnabled)
            throw new ForbiddenException("Two-factor authentication is required by workspace policy. Enable 2FA in security settings.", "two_factor_required");
        var permission = PermissionRules.EffectiveProjectPermission(row.Role, row.Visibility, row.AccessLevel);
        if (permission == ProjectPermission.None) return null;
        return new ProjectAccess(projectId, row.WorkspaceId, userId, row.Role.Value, permission, row.Visibility, row.IsArchived, row.WorkspaceArchived);
    }

    public async Task<ProjectAccess> RequireProjectAsync(Guid projectId, ProjectPermission minimum, CancellationToken ct, bool requireWritable = false)
    {
        var access = await TryGetProjectAccessAsync(projectId, currentUser.UserId, ct)
                     ?? throw new NotFoundException("Project");
        if (!access.Has(minimum)) throw new ForbiddenException();
        if (requireWritable) EnsureWritable(access);
        return access;
    }

    public async Task<(TaskItem Task, ProjectAccess Access)> RequireTaskAsync(
        Guid taskId, ProjectPermission minimum, CancellationToken ct, bool requireWritable = false, bool tracking = false)
    {
        var query = tracking ? db.Tasks : db.Tasks.AsNoTracking();
        var task = await query.FirstOrDefaultAsync(t => t.Id == taskId, ct) ?? throw new NotFoundException("Task");
        var access = await TryGetProjectAccessAsync(task.ProjectId, currentUser.UserId, ct)
                     ?? throw new NotFoundException("Task");
        if (!access.Has(minimum)) throw new ForbiddenException();
        if (requireWritable)
        {
            EnsureWritable(access);
            if (task.IsArchived)
                throw new ConflictException("The task is archived. Restore it before making changes.", "task_archived");
        }
        return (task, access);
    }

    public IQueryable<Project> VisibleProjects(Guid userId) =>
        db.Projects.Where(p => db.WorkspaceMembers.Any(m =>
            m.WorkspaceId == p.WorkspaceId && m.UserId == userId &&
            (m.Role == WorkspaceRole.Owner || m.Role == WorkspaceRole.Admin ||
             p.Visibility == ProjectVisibility.Workspace ||
             p.Members.Any(pm => pm.UserId == userId))));

    public IQueryable<Guid> MemberWorkspaceIds(Guid userId) =>
        db.WorkspaceMembers.Where(m => m.UserId == userId).Select(m => m.WorkspaceId);

    private static void EnsureWritable(ProjectAccess access)
    {
        if (access.WorkspaceArchived)
            throw new ConflictException("The workspace is archived. Restore it before making changes.", "workspace_archived");
        if (access.ProjectArchived)
            throw new ConflictException("The project is archived. Restore it before making changes.", "project_archived");
    }
}
