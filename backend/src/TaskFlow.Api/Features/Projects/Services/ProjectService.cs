using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed class ProjectService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IAccessService access,
    IActivityLogger activity,
    INotificationDispatcher notifications,
    TimeProvider clock) : IProjectService
{
    /// <summary>Default board created atomically with every project.</summary>
    internal static readonly (string Name, TaskItemStatus Status)[] DefaultColumns =
    [
        ("To Do", TaskItemStatus.Todo),
        ("In Progress", TaskItemStatus.InProgress),
        ("In Review", TaskItemStatus.InReview),
        ("Done", TaskItemStatus.Done)
    ];

    public async Task<PagedResult<ProjectSummaryDto>> ListAsync(ProjectListQuery query, CancellationToken ct)
    {
        var userId = currentUser.UserId;
        if (query.WorkspaceId is { } wsId)
            await access.RequireWorkspaceAsync(wsId, WorkspaceAction.View, ct);

        var archived = query.Archived == true;
        var q = access.VisibleProjects(userId).AsNoTracking().Where(p => p.IsArchived == archived);
        if (query.WorkspaceId is { } w) q = q.Where(p => p.WorkspaceId == w);
        if (query.Status is { } st) q = q.Where(p => p.Status == st);
        if (query.Priority is { } pr) q = q.Where(p => p.Priority == pr);
        if (query.Visibility is { } vis) q = q.Where(p => p.Visibility == vis);
        if (query.DueFrom is { } df) q = q.Where(p => p.DueDate != null && p.DueDate >= df);
        if (query.DueTo is { } dt) q = q.Where(p => p.DueDate != null && p.DueDate <= dt);
        if (query.MineOnly == true) q = q.Where(p => p.Members.Any(m => m.UserId == userId));
        if (query.SearchTerm is { } s) q = q.Where(p => p.Name.Contains(s) || (p.Description != null && p.Description.Contains(s)));

        var ordered = (query.SortBy?.ToLowerInvariant()) switch
        {
            "duedate" => q.OrderByDir(p => p.DueDate, query.Descending),
            "createdat" => q.OrderByDir(p => p.CreatedAt, query.Descending),
            "updatedat" => q.OrderByDir(p => p.UpdatedAt, query.Descending),
            "status" => q.OrderByDir(p => p.Status, query.Descending),
            "priority" => q.OrderByDir(p => p.Priority, query.Descending),
            _ => q.OrderByDir(p => p.Name, query.Descending)
        };

        var page = await ordered.ThenBy(p => p.Id)
            .Select(p => new
            {
                p.Id, p.WorkspaceId, WorkspaceName = p.Workspace!.Name, p.Name, p.Description, p.Status, p.Priority, p.Visibility,
                p.StartDate, p.DueDate, p.IsArchived,
                Total = db.Tasks.Count(t => t.ProjectId == p.Id && !t.IsArchived && t.Status != TaskItemStatus.Cancelled),
                Done = db.Tasks.Count(t => t.ProjectId == p.Id && !t.IsArchived && t.Status == TaskItemStatus.Done),
                Members = p.Members.Count,
                p.CreatedAt, p.UpdatedAt
            })
            .ToPagedResultAsync(query, ct);

        return page.Map(p => new ProjectSummaryDto(p.Id, p.WorkspaceId, p.WorkspaceName, p.Name, p.Description, p.Status, p.Priority,
            p.Visibility, p.StartDate, p.DueDate, p.IsArchived, p.Total, p.Done, ProgressCalculator.Percent(p.Done, p.Total), p.Members,
            p.CreatedAt, p.UpdatedAt));
    }

    public async Task<ProjectDetailDto> CreateAsync(Guid workspaceId, CreateProjectRequest r, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(workspaceId, WorkspaceAction.CreateProject, ct, requireActive: true);
        var userId = currentUser.UserId;
        var now = clock.GetUtcNow().UtcDateTime;

        var initialMembers = (r.MemberIds ?? []).Where(id => id != userId).Distinct().ToList();
        if (initialMembers.Count > 0)
        {
            var eligible = await db.WorkspaceMembers
                .Where(m => m.WorkspaceId == workspaceId && initialMembers.Contains(m.UserId))
                .Select(m => new { m.UserId, m.Role }).ToListAsync(ct);
            var missing = initialMembers.Except(eligible.Select(e => e.UserId)).ToList();
            if (missing.Count > 0)
                throw new BusinessRuleException("Project members must be members of the workspace.", "not_workspace_member");
        }
        var viewers = await db.WorkspaceMembers
            .Where(m => m.WorkspaceId == workspaceId && initialMembers.Contains(m.UserId) && m.Role == WorkspaceRole.Viewer)
            .Select(m => m.UserId).ToListAsync(ct);

        var project = new Project
        {
            Id = Guid.CreateVersion7(),
            WorkspaceId = workspaceId,
            Name = r.Name.Trim(),
            Description = TextNormalizer.CleanOptional(r.Description),
            Status = r.Status ?? ProjectStatus.Planning,
            Priority = r.Priority ?? Priority.Medium,
            Visibility = r.Visibility ?? ProjectVisibility.Workspace,
            StartDate = r.StartDate,
            DueDate = r.DueDate,
            BudgetAmount = r.BudgetAmount,
            CreatedById = userId,
            CreatedAt = now
        };
        db.Projects.Add(project);
        db.ProjectMembers.Add(new ProjectMember { ProjectId = project.Id, UserId = userId, AccessLevel = ProjectAccessLevel.Manager, AddedAt = now, AddedById = userId });
        foreach (var memberId in initialMembers)
        {
            db.ProjectMembers.Add(new ProjectMember
            {
                ProjectId = project.Id, UserId = memberId, AddedAt = now, AddedById = userId,
                AccessLevel = viewers.Contains(memberId) ? ProjectAccessLevel.Viewer : ProjectAccessLevel.Editor
            });
        }
        for (var i = 0; i < DefaultColumns.Length; i++)
        {
            db.KanbanColumns.Add(new KanbanColumn
            {
                Id = Guid.CreateVersion7(), ProjectId = project.Id, Name = DefaultColumns[i].Name, Position = i,
                IsDefault = i == 0, MappedStatus = DefaultColumns[i].Status, CreatedAt = now
            });
        }
        activity.Log(workspaceId, project.Id, null, ActivityTypes.ProjectCreated, $"Created project \"{project.Name}\"");
        await notifications.NotifyAsync(initialMembers, NotificationType.ProjectMembership, "Added to a project",
            $"You were added to the project \"{project.Name}\".", "project", project.Id, ct);

        // One SaveChanges => project, members, default columns and activity commit in one transaction.
        await db.SaveChangesAsync(ct);
        return await GetAsync(project.Id, ct);
    }

    public async Task<ProjectDetailDto> GetAsync(Guid id, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(id, ProjectPermission.View, ct);
        return await LoadDetailAsync(id, acc, ct);
    }

    public async Task<ProjectDetailDto> UpdateAsync(Guid id, UpdateProjectRequest r, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(id, ProjectPermission.Manage, ct, requireWritable: true);
        var p = await db.Projects.FirstAsync(x => x.Id == id, ct);
        db.ApplyClientRowVersion(p, r.RowVersion);

        var changes = new List<string>();
        if (r.Name is not null && r.Name.Trim() != p.Name) { p.Name = r.Name.Trim(); changes.Add("name"); }
        if (r.Description is not null) { p.Description = TextNormalizer.CleanOptional(r.Description); changes.Add("description"); }
        if (r.Status is { } st && st != p.Status) { p.Status = st; changes.Add("status"); }
        if (r.Priority is { } pr && pr != p.Priority) { p.Priority = pr; changes.Add("priority"); }
        if (r.Visibility is { } vis && vis != p.Visibility) { p.Visibility = vis; changes.Add("visibility"); }
        if (r.ClearStartDate) { p.StartDate = null; changes.Add("startDate"); } else if (r.StartDate is { } sd) { p.StartDate = sd; changes.Add("startDate"); }
        if (r.ClearDueDate) { p.DueDate = null; changes.Add("dueDate"); } else if (r.DueDate is { } dd) { p.DueDate = dd; changes.Add("dueDate"); }
        if (r.ClearBudget) { p.BudgetAmount = null; changes.Add("budget"); } else if (r.BudgetAmount is { } b) { p.BudgetAmount = b; changes.Add("budget"); }

        if (p.StartDate is { } s && p.DueDate is { } d && d < s)
            throw new ValidationAppException("dueDate", "Due date cannot be before the start date.");

        if (changes.Count > 0)
        {
            activity.Log(acc.WorkspaceId, id, null, ActivityTypes.ProjectUpdated, $"Updated project ({string.Join(", ", changes.Distinct())})", new { changes });
            await db.SaveChangesAsync(ct);
        }
        return await LoadDetailAsync(id, acc, ct);
    }

    public async Task<ProjectDetailDto> ArchiveAsync(Guid id, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(id, ProjectPermission.Manage, ct);
        if (acc.WorkspaceArchived) throw new ConflictException("The workspace is archived.", "workspace_archived");
        var p = await db.Projects.FirstAsync(x => x.Id == id, ct);
        if (p.IsArchived) throw new ConflictException("The project is already archived.", "already_archived");
        p.IsArchived = true;
        p.ArchivedAt = clock.GetUtcNow().UtcDateTime;
        // Stop running timers on this project so time cannot keep accruing on an archived project.
        await db.TimerStates.Where(t => t.ProjectId == id).ExecuteDeleteAsync(ct);
        activity.Log(acc.WorkspaceId, id, null, ActivityTypes.ProjectArchived, $"Archived project \"{p.Name}\"");
        await db.SaveChangesAsync(ct);
        return await LoadDetailAsync(id, acc with { ProjectArchived = true }, ct);
    }

    public async Task<ProjectDetailDto> RestoreAsync(Guid id, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(id, ProjectPermission.Manage, ct);
        if (acc.WorkspaceArchived) throw new ConflictException("The workspace is archived.", "workspace_archived");
        var p = await db.Projects.FirstAsync(x => x.Id == id, ct);
        if (!p.IsArchived) throw new ConflictException("The project is not archived.", "not_archived");
        p.IsArchived = false;
        p.ArchivedAt = null;
        activity.Log(acc.WorkspaceId, id, null, ActivityTypes.ProjectRestored, $"Restored project \"{p.Name}\"");
        await db.SaveChangesAsync(ct);
        return await LoadDetailAsync(id, acc with { ProjectArchived = false }, ct);
    }

    public async Task<ProjectOverviewDto> GetOverviewAsync(Guid id, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(id, ProjectPermission.View, ct);
        var detail = await LoadDetailAsync(id, acc, ct);
        var today = clock.TodayUtc();
        var weekEnd = today.AddDays(7);

        var tasks = db.Tasks.AsNoTracking().Where(t => t.ProjectId == id && !t.IsArchived);
        var byStatus = await tasks.GroupBy(t => t.Status).Select(g => new StatusCountDto(g.Key, g.Count())).ToListAsync(ct);
        var total = byStatus.Sum(s => s.Count);
        var completed = byStatus.Where(s => s.Status == TaskItemStatus.Done).Sum(s => s.Count);
        var cancelled = byStatus.Where(s => s.Status == TaskItemStatus.Cancelled).Sum(s => s.Count);
        var open = total - completed - cancelled;
        var overdue = await tasks.CountAsync(t => t.DueDate != null && t.DueDate < today && t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled, ct);
        var dueWeek = await tasks.CountAsync(t => t.DueDate != null && t.DueDate >= today && t.DueDate <= weekEnd && t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled, ct);
        var unassigned = await tasks.CountAsync(t => !t.Assignees.Any() && t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled, ct);

        // Fill missing statuses with zero so charts have stable series.
        var fullStatus = Enum.GetValues<TaskItemStatus>()
            .Select(s => new StatusCountDto(s, byStatus.FirstOrDefault(b => b.Status == s)?.Count ?? 0)).ToList();

        var members = (await ListMembersAsync(id, ct)).Take(12).ToList();
        var recent = await db.ActivityLogs.AsNoTracking().Where(a => a.ProjectId == id)
            .OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id).Take(15)
            .Select(a => new ActivityDto(a.Id, a.ActionType, a.Summary, a.ActorId, a.Actor!.FullName, a.ProjectId, a.TaskId, a.CreatedAt))
            .ToListAsync(ct);
        var tracked = await db.TimeEntries.Where(e => e.ProjectId == id).SumAsync(e => (long?)e.DurationSeconds, ct) ?? 0;
        var deliverables = await db.Deliverables.CountAsync(d => d.ProjectId == id, ct);

        return new ProjectOverviewDto(detail, ProgressCalculator.Percent(completed, total - cancelled),
            new ProjectTaskStatsDto(total, open, completed, overdue, dueWeek, unassigned, fullStatus),
            members, recent, tracked, deliverables);
    }

    public async Task<PagedResult<ActivityDto>> GetActivityAsync(Guid id, PageQuery query, CancellationToken ct)
    {
        await access.RequireProjectAsync(id, ProjectPermission.View, ct);
        return await db.ActivityLogs.AsNoTracking().Where(a => a.ProjectId == id)
            .OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id)
            .Select(a => new ActivityDto(a.Id, a.ActionType, a.Summary, a.ActorId, a.Actor!.FullName, a.ProjectId, a.TaskId, a.CreatedAt))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<IReadOnlyList<ProjectMemberDto>> ListMembersAsync(Guid id, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(id, ProjectPermission.View, ct);
        var rows = await db.ProjectMembers.AsNoTracking().Where(m => m.ProjectId == id)
            .OrderBy(m => m.User!.FullName).ThenBy(m => m.UserId)
            .Select(m => new
            {
                m.UserId, m.User!.FullName, Email = m.User.Email!, HasAvatar = m.User.AvatarStorageKey != null, m.AccessLevel,
                Role = db.WorkspaceMembers.Where(w => w.WorkspaceId == acc.WorkspaceId && w.UserId == m.UserId).Select(w => (WorkspaceRole?)w.Role).FirstOrDefault(),
                m.AddedAt
            })
            .Take(500)
            .ToListAsync(ct);
        return rows.Where(r => r.Role is not null)
            .Select(r => new ProjectMemberDto(r.UserId, r.FullName, r.Email, r.HasAvatar ? $"/api/v1/users/{r.UserId}/avatar" : null,
                r.AccessLevel, r.Role!.Value, r.AddedAt))
            .ToList();
    }

    public async Task<ProjectMemberDto> AddMemberAsync(Guid id, AddProjectMemberRequest r, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(id, ProjectPermission.Manage, ct, requireWritable: true);
        var userId = r.UserId!.Value;
        var wsRole = await access.GetWorkspaceRoleAsync(acc.WorkspaceId, userId, ct)
                     ?? throw new BusinessRuleException("Only members of the workspace can be added to its projects.", "not_workspace_member");
        if (wsRole == WorkspaceRole.Viewer && r.AccessLevel != ProjectAccessLevel.Viewer)
            throw new BusinessRuleException("Workspace viewers can only be project viewers.", "viewer_cannot_edit");
        if (await db.ProjectMembers.AnyAsync(m => m.ProjectId == id && m.UserId == userId, ct))
            throw new ConflictException("This user is already a project member.", "already_member");

        var now = clock.GetUtcNow().UtcDateTime;
        db.ProjectMembers.Add(new ProjectMember { ProjectId = id, UserId = userId, AccessLevel = r.AccessLevel, AddedAt = now, AddedById = currentUser.UserId });
        var (name, projectName) = await NamesAsync(id, userId, ct);
        activity.Log(acc.WorkspaceId, id, null, ActivityTypes.ProjectMemberAdded, $"Added {name} as {r.AccessLevel}", new { userId, r.AccessLevel });
        await notifications.NotifyAsync([userId], NotificationType.ProjectMembership, "Added to a project",
            $"You were added to \"{projectName}\" as {r.AccessLevel}.", "project", id, ct);
        await db.SaveChangesAsync(ct);
        return (await ListMembersAsync(id, ct)).First(m => m.UserId == userId);
    }

    public async Task<ProjectMemberDto> UpdateMemberAsync(Guid id, Guid userId, UpdateProjectMemberRequest r, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(id, ProjectPermission.Manage, ct, requireWritable: true);
        var member = await db.ProjectMembers.FirstOrDefaultAsync(m => m.ProjectId == id && m.UserId == userId, ct)
                     ?? throw new NotFoundException("Project member");
        var level = r.AccessLevel!.Value;
        var wsRole = await access.GetWorkspaceRoleAsync(acc.WorkspaceId, userId, ct);
        if (wsRole == WorkspaceRole.Viewer && level != ProjectAccessLevel.Viewer)
            throw new BusinessRuleException("Workspace viewers can only be project viewers.", "viewer_cannot_edit");
        if (member.AccessLevel != level)
        {
            member.AccessLevel = level;
            var (name, _) = await NamesAsync(id, userId, ct);
            activity.Log(acc.WorkspaceId, id, null, ActivityTypes.ProjectMemberChanged, $"Changed {name}'s project access to {level}", new { userId, level });
            await db.SaveChangesAsync(ct);
        }
        return (await ListMembersAsync(id, ct)).First(m => m.UserId == userId);
    }

    public async Task RemoveMemberAsync(Guid id, Guid userId, CancellationToken ct)
    {
        var self = userId == currentUser.UserId;
        var acc = await access.RequireProjectAsync(id, self ? ProjectPermission.View : ProjectPermission.Manage, ct, requireWritable: true);
        var member = await db.ProjectMembers.FirstOrDefaultAsync(m => m.ProjectId == id && m.UserId == userId, ct)
                     ?? throw new NotFoundException("Project member");

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        db.ProjectMembers.Remove(member);
        var wsRole = await access.GetWorkspaceRoleAsync(acc.WorkspaceId, userId, ct);
        var losesAccess = acc.Visibility == ProjectVisibility.Private && wsRole is WorkspaceRole.Member or WorkspaceRole.Viewer;
        var losesEdit = wsRole is WorkspaceRole.Member or WorkspaceRole.Viewer;
        if (losesAccess || losesEdit)
        {
            // Without project membership they can no longer work on tasks here: drop assignments and running timers.
            await db.TaskAssignees.Where(a => a.UserId == userId && a.Task!.ProjectId == id).ExecuteDeleteAsync(ct);
            await db.TimerStates.Where(t => t.UserId == userId && t.ProjectId == id).ExecuteDeleteAsync(ct);
        }
        var (name, _) = await NamesAsync(id, userId, ct);
        activity.Log(acc.WorkspaceId, id, null, ActivityTypes.ProjectMemberRemoved, self ? $"{name} left the project" : $"Removed {name} from the project", new { userId });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    private async Task<(string UserName, string ProjectName)> NamesAsync(Guid projectId, Guid userId, CancellationToken ct)
    {
        var userName = await db.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstOrDefaultAsync(ct) ?? "user";
        var projectName = await db.Projects.Where(p => p.Id == projectId).Select(p => p.Name).FirstAsync(ct);
        return (userName, projectName);
    }

    private async Task<ProjectDetailDto> LoadDetailAsync(Guid id, ProjectAccess acc, CancellationToken ct)
    {
        var row = await db.Projects.AsNoTracking().Where(p => p.Id == id)
            .Select(p => new { p, WorkspaceName = p.Workspace!.Name, p.Workspace.Currency, CreatedByName = p.CreatedBy!.FullName })
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Project");
        var p = row.p;
        var actions = acc.IsWritable
            ? PermissionRules.PermittedProjectActions(acc.Permission)
            : PermissionRules.PermittedProjectActions(ProjectPermission.View)
                .Concat(acc.Permission == ProjectPermission.Manage && !acc.WorkspaceArchived ? new[] { "RestoreProject" } : Array.Empty<string>())
                .ToList();
        return new ProjectDetailDto(p.Id, p.WorkspaceId, row.WorkspaceName, p.Name, p.Description, p.Status, p.Priority, p.Visibility,
            p.StartDate, p.DueDate, p.BudgetAmount, row.Currency, p.IsArchived, p.ArchivedAt, p.CreatedById, row.CreatedByName,
            acc.Permission, actions, p.CreatedAt, p.UpdatedAt, p.RowVersion.ToToken());
    }
}
