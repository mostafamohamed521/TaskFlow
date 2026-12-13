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
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class TaskService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IAccessService access,
    IKanbanService kanban,
    IActivityLogger activity,
    INotificationDispatcher notifications,
    TimeProvider clock) : ITaskService
{
    public async Task<PagedResult<TaskListItemDto>> ListProjectTasksAsync(Guid projectId, TaskListQuery query, CancellationToken ct)
    {
        await access.RequireProjectAsync(projectId, ProjectPermission.View, ct);
        var q = ApplyFilters(db.Tasks.AsNoTracking().Where(t => t.ProjectId == projectId), query);
        return await PageAsync(q, query, ct);
    }

    public async Task<PagedResult<TaskListItemDto>> ListMyTasksAsync(MyTaskListQuery query, CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var visible = access.VisibleProjects(userId);
        if (query.WorkspaceId is { } ws) visible = visible.Where(p => p.WorkspaceId == ws);
        if (query.ProjectId is { } pid) visible = visible.Where(p => p.Id == pid);

        var q = db.Tasks.AsNoTracking()
            .Where(t => t.Assignees.Any(a => a.UserId == userId) && visible.Any(p => p.Id == t.ProjectId && !p.IsArchived));
        if (!query.IncludeCompleted && query.Status is null)
            q = q.Where(t => t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled);
        q = ApplyFilters(q, query);
        if (query.SortBy is null) { query.SortBy = "dueDate"; }
        return await PageAsync(q, query, ct);
    }

    private IQueryable<TaskItem> ApplyFilters(IQueryable<TaskItem> q, TaskListQuery query)
    {
        var archived = query.Archived == true;
        q = q.Where(t => t.IsArchived == archived);
        if (query.Status is { } st) q = q.Where(t => t.Status == st);
        if (query.Priority is { } pr) q = q.Where(t => t.Priority == pr);
        if (query.AssigneeId is { } a) q = q.Where(t => t.Assignees.Any(x => x.UserId == a));
        if (query.Unassigned == true) q = q.Where(t => !t.Assignees.Any());
        if (query.ColumnId is { } c) q = q.Where(t => t.ColumnId == c);
        if (query.DueFrom is { } df) q = q.Where(t => t.DueDate != null && t.DueDate >= df);
        if (query.DueTo is { } dt) q = q.Where(t => t.DueDate != null && t.DueDate <= dt);
        if (query.Overdue == true)
        {
            var today = clock.TodayUtc();
            q = q.Where(t => t.DueDate != null && t.DueDate < today && t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled);
        }
        if (query.SearchTerm is { } s) q = q.Where(t => t.Title.Contains(s) || (t.Description != null && t.Description.Contains(s)));
        return q;
    }

    private async Task<PagedResult<TaskListItemDto>> PageAsync(IQueryable<TaskItem> q, TaskListQuery query, CancellationToken ct)
    {
        var ordered = (query.SortBy?.ToLowerInvariant()) switch
        {
            "duedate" => q.OrderBy(t => t.DueDate == null).ThenByDescendingIf(t => t.DueDate, query.Descending),
            "priority" => q.OrderByDir(t => t.Priority == Priority.Urgent ? 0 : t.Priority == Priority.High ? 1 : t.Priority == Priority.Medium ? 2 : 3, query.Descending),
            "title" => q.OrderByDir(t => t.Title, query.Descending),
            "createdat" => q.OrderByDir(t => t.CreatedAt, query.Descending),
            "updatedat" => q.OrderByDir(t => t.UpdatedAt, query.Descending),
            "status" => q.OrderByDir(t => t.Status, query.Descending),
            _ => q.OrderBy(t => t.ColumnId).ThenByDescendingIf(t => t.Position, query.Descending)
        };
        var page = await ordered.ThenBy(t => t.Id).Select(TaskProjections.Row(db)).ToPagedResultAsync(query, ct);
        var today = clock.TodayUtc();
        return page.Map(r => TaskProjections.ToListItem(r, today));
    }

    public async Task<TaskDetailDto> CreateAsync(Guid projectId, CreateTaskRequest r, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(projectId, ProjectPermission.Edit, ct, requireWritable: true);
        var userId = currentUser.UserId;
        var assigneeIds = (r.AssigneeIds ?? []).Distinct().ToList();
        await EnsureAssignableAsync(projectId, assigneeIds, ct);
        await EnsureMilestoneInProjectAsync(projectId, r.MilestoneId, ct);
        var labelIds = (r.LabelIds ?? []).Distinct().ToList();
        await EnsureLabelsInProjectAsync(projectId, labelIds, ct);

        var (columnId, position, status) = await kanban.ResolveNewTaskPlacementAsync(projectId, r.ColumnId, r.Status, ct);
        var now = clock.GetUtcNow().UtcDateTime;
        var task = new TaskItem
        {
            Id = Guid.CreateVersion7(),
            ProjectId = projectId,
            ColumnId = columnId,
            MilestoneId = r.MilestoneId,
            Position = position,
            Title = r.Title.Trim(),
            Description = TextNormalizer.CleanOptional(r.Description),
            Priority = r.Priority ?? Priority.Medium,
            Status = status,
            CompletedAt = status == TaskItemStatus.Done ? now : null,
            StartDate = r.StartDate,
            DueDate = r.DueDate,
            EstimateMinutes = r.EstimateMinutes,
            CreatedById = userId,
            CreatedAt = now
        };
        db.Tasks.Add(task);
        foreach (var a in assigneeIds)
            db.TaskAssignees.Add(new TaskAssignee { TaskId = task.Id, UserId = a, AddedAt = now, AddedById = userId });
        foreach (var lid in labelIds)
            db.TaskLabels.Add(new TaskLabel { TaskId = task.Id, LabelId = lid });

        activity.Log(acc.WorkspaceId, projectId, task.Id, ActivityTypes.TaskCreated, $"Created task \"{task.Title}\"");
        await notifications.NotifyAsync(assigneeIds, NotificationType.TaskAssigned, "New task assigned to you",
            $"You were assigned to \"{task.Title}\".", "task", task.Id, ct);
        await db.SaveChangesAsync(ct);
        return await GetAsync(task.Id, ct);
    }

    public async Task<TaskDetailDto> GetAsync(Guid id, CancellationToken ct)
    {
        var (_, acc) = await access.RequireTaskAsync(id, ProjectPermission.View, ct);
        var userId = currentUser.UserId;
        var row = await db.Tasks.AsNoTracking().Where(t => t.Id == id).Select(t => new
        {
            t,
            ProjectName = t.Project!.Name,
            ColumnName = t.Column != null ? t.Column.Name : null,
            MilestoneTitle = t.Milestone != null ? t.Milestone.Title : null,
            CreatedByName = t.CreatedBy!.FullName,
            CreatedByAvatar = t.CreatedBy.AvatarStorageKey != null,
            ArchivedByName = t.ArchivedBy != null ? t.ArchivedBy.FullName : null,
            ArchivedByAvatar = t.ArchivedBy != null && t.ArchivedBy.AvatarStorageKey != null,
            Assignees = t.Assignees.OrderBy(a => a.AddedAt).Select(a => new { a.UserId, a.User!.FullName, HasAvatar = a.User.AvatarStorageKey != null }).ToList(),
            Labels = t.Labels.OrderBy(l => l.Label!.Name).Select(l => new LabelDto(l.LabelId, l.Label!.ProjectId, l.Label.Name, l.Label.Color, l.Label.CreatedAt)).ToList(),
            Checklist = t.ChecklistItems.OrderBy(c => c.Position).ThenBy(c => c.Id)
                .Select(c => new ChecklistItemDto(c.Id, c.Title, c.IsCompleted, c.Position, c.CompletedAt)).ToList(),
            DependsOn = db.TaskDependencies.Where(d => d.TaskId == t.Id).Select(d => new DependencyRefDto(d.DependsOnTaskId, d.DependsOnTask!.Title, d.DependsOnTask.Status)).ToList(),
            Blocks = db.TaskDependencies.Where(d => d.DependsOnTaskId == t.Id).Select(d => new DependencyRefDto(d.TaskId, d.Task!.Title, d.Task.Status)).ToList(),
            Comments = db.TaskComments.Count(c => c.TaskId == t.Id && c.DeletedAt == null),
            Attachments = db.TaskAttachments.Count(a => a.TaskId == t.Id),
            Tracked = db.TimeEntries.Where(e => e.TaskId == t.Id).Sum(e => (long?)e.DurationSeconds) ?? 0
        }).FirstAsync(ct);

        var t = row.t;
        var today = clock.TodayUtc();
        var canEdit = acc.IsWritable && acc.Has(ProjectPermission.Edit) && !t.IsArchived;
        var canDelete = acc.IsWritable && (acc.Has(ProjectPermission.Manage) || (acc.Has(ProjectPermission.Edit) && t.CreatedById == userId));
        var archivedByRef = t.ArchivedById is { } aid && row.ArchivedByName is not null
            ? TaskProjections.ToRef(aid, row.ArchivedByName, row.ArchivedByAvatar)
            : null;
        return new TaskDetailDto(t.Id, t.ProjectId, row.ProjectName, acc.WorkspaceId, t.ColumnId, row.ColumnName, t.Title, t.Description,
            t.Priority, t.Status, t.StartDate, t.DueDate, t.Position, t.EstimateMinutes, t.IsArchived, t.ArchivedAt, t.CompletedAt,
            TaskProjections.IsOverdue(t.DueDate, t.Status, today),
            ProgressCalculator.TaskPercent(t.Status, row.Checklist.Count(c => c.IsCompleted), row.Checklist.Count),
            TaskProjections.ToRef(t.CreatedById, row.CreatedByName, row.CreatedByAvatar),
            row.Assignees.Select(a => TaskProjections.ToRef(a.UserId, a.FullName, a.HasAvatar)).ToList(),
            row.Checklist, row.DependsOn, row.Blocks, row.Comments, row.Attachments, row.Tracked,
            canEdit, canDelete, t.CreatedAt, t.UpdatedAt, t.RowVersion.ToToken(),
            t.MilestoneId, row.MilestoneTitle, archivedByRef, row.Labels);
    }

    public async Task<TaskDetailDto> UpdateAsync(Guid id, UpdateTaskRequest r, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(id, ProjectPermission.Edit, ct, requireWritable: true, tracking: true);
        db.ApplyClientRowVersion(task, r.RowVersion);
        var changes = new List<string>();
        if (r.Title is not null && r.Title.Trim() != task.Title) { task.Title = r.Title.Trim(); changes.Add("title"); }
        if (r.Description is not null) { task.Description = TextNormalizer.CleanOptional(r.Description); changes.Add("description"); }
        if (r.Priority is { } p && p != task.Priority) { task.Priority = p; changes.Add("priority"); }
        if (r.ClearStartDate) { task.StartDate = null; changes.Add("startDate"); } else if (r.StartDate is { } sd) { task.StartDate = sd; changes.Add("startDate"); }
        if (r.ClearDueDate) { task.DueDate = null; changes.Add("dueDate"); } else if (r.DueDate is { } dd) { task.DueDate = dd; changes.Add("dueDate"); }
        if (r.ClearEstimate) { task.EstimateMinutes = null; changes.Add("estimate"); } else if (r.EstimateMinutes is { } est) { task.EstimateMinutes = est; changes.Add("estimate"); }
        if (r.ClearMilestone) { task.MilestoneId = null; changes.Add("milestone"); }
        else if (r.MilestoneId is { } mid && mid != task.MilestoneId)
        {
            await EnsureMilestoneInProjectAsync(task.ProjectId, mid, ct);
            task.MilestoneId = mid;
            changes.Add("milestone");
        }
        if (task.StartDate is { } s && task.DueDate is { } d && d < s)
            throw new ValidationAppException("dueDate", "Due date cannot be before the start date.");

        if (changes.Count > 0)
        {
            activity.Log(acc.WorkspaceId, task.ProjectId, task.Id, ActivityTypes.TaskUpdated, $"Updated {string.Join(", ", changes)}", new { changes });
            await db.SaveChangesAsync(ct);
        }
        return await GetAsync(id, ct);
    }

    public async Task<TaskDetailDto> ChangeStatusAsync(Guid id, UpdateTaskStatusRequest r, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(id, ProjectPermission.Edit, ct, requireWritable: true, tracking: true);
        db.ApplyClientRowVersion(task, r.RowVersion);
        var old = task.Status;
        if (await kanban.ChangeStatusTrackedAsync(task, r.Status!.Value, ct))
        {
            activity.Log(acc.WorkspaceId, task.ProjectId, task.Id, ActivityTypes.TaskStatusChanged, $"Changed status from {old} to {task.Status}", new { from = old, to = task.Status });
            await db.SaveChangesAsync(ct);
        }
        return await GetAsync(id, ct);
    }

    public async Task<TaskDetailDto> MoveAsync(Guid id, MoveTaskRequest r, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(id, ProjectPermission.Edit, ct, requireWritable: true, tracking: true);
        db.ApplyClientRowVersion(task, r.RowVersion);
        var oldColumn = task.ColumnId;
        var oldStatus = task.Status;
        if (await kanban.MoveTrackedTaskAsync(task, r.ColumnId!.Value, r.Position!.Value, ct))
        {
            var summary = oldColumn == task.ColumnId ? "Reordered card" : "Moved card to another column";
            if (oldStatus != task.Status) summary += $" (status {oldStatus} → {task.Status})";
            activity.Log(acc.WorkspaceId, task.ProjectId, task.Id, ActivityTypes.TaskMoved, summary,
                new { fromColumn = oldColumn, toColumn = task.ColumnId, position = task.Position });
            // All position updates (source + target columns) are committed in one transaction.
            await db.SaveChangesAsync(ct);
        }
        return await GetAsync(id, ct);
    }

    public async Task<TaskDetailDto> ArchiveAsync(Guid id, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(id, ProjectPermission.Edit, ct, requireWritable: false, tracking: true);
        if (!acc.IsWritable) throw new ConflictException("The project or workspace is archived.", "project_archived");
        if (task.IsArchived) throw new ConflictException("The task is already archived.", "already_archived");
        task.IsArchived = true;
        task.ArchivedAt = clock.GetUtcNow().UtcDateTime;
        task.ArchivedById = currentUser.UserId;
        await kanban.CompactColumnAsync(task.ColumnId, task.Id, ct);
        activity.Log(acc.WorkspaceId, task.ProjectId, task.Id, ActivityTypes.TaskArchived, $"Archived task \"{task.Title}\"");
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    public async Task<TaskDetailDto> RestoreAsync(Guid id, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(id, ProjectPermission.Edit, ct, requireWritable: false, tracking: true);
        if (!acc.IsWritable) throw new ConflictException("The project or workspace is archived.", "project_archived");
        if (!task.IsArchived) throw new ConflictException("The task is not archived.", "not_archived");
        task.IsArchived = false;
        task.ArchivedAt = null;
        task.ArchivedById = null;
        if (task.ColumnId is { } col)
            task.Position = await db.Tasks.CountAsync(t => t.ColumnId == col && !t.IsArchived && t.Id != task.Id, ct);
        activity.Log(acc.WorkspaceId, task.ProjectId, task.Id, ActivityTypes.TaskRestored, $"Restored task \"{task.Title}\"");
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(id, ProjectPermission.Edit, ct, requireWritable: false, tracking: true);
        if (!acc.IsWritable) throw new ConflictException("The project or workspace is archived.", "project_archived");
        if (!acc.Has(ProjectPermission.Manage) && task.CreatedById != currentUser.UserId)
            throw new ForbiddenException("Only the task creator or a project manager can delete this task.");

        task.DeletedAt = clock.GetUtcNow().UtcDateTime;   // soft delete; hidden by the global query filter
        if (!task.IsArchived) await kanban.CompactColumnAsync(task.ColumnId, task.Id, ct);
        await db.TimerStates.Where(t => t.TaskId == id).ExecuteDeleteAsync(ct);
        activity.Log(acc.WorkspaceId, task.ProjectId, task.Id, ActivityTypes.TaskDeleted, $"Deleted task \"{task.Title}\"");
        await db.SaveChangesAsync(ct);
    }

    public async Task<TaskDetailDto> MoveToProjectAsync(Guid id, MoveTaskProjectRequest r, CancellationToken ct)
    {
        var (task, sourceAcc) = await access.RequireTaskAsync(id, ProjectPermission.Edit, ct, requireWritable: true, tracking: true);
        db.ApplyClientRowVersion(task, r.RowVersion);
        var targetProjectId = r.TargetProjectId!.Value;
        if (targetProjectId == task.ProjectId) return await GetAsync(id, ct);

        var targetAcc = await access.RequireProjectAsync(targetProjectId, ProjectPermission.Edit, ct, requireWritable: true);
        if (targetAcc.WorkspaceId != sourceAcc.WorkspaceId)
            throw new BusinessRuleException("Tasks can only be moved to projects in the same workspace.", "cross_workspace_move");

        var oldProjectId = task.ProjectId;
        var oldColumnId = task.ColumnId;
        var (columnId, position, status) = await kanban.ResolveNewTaskPlacementAsync(targetProjectId, r.TargetColumnId, task.Status, ct);

        await kanban.CompactColumnAsync(oldColumnId, task.Id, ct);
        task.ProjectId = targetProjectId;
        task.ColumnId = columnId;
        task.Position = position;
        task.Status = status;
        task.MilestoneId = null;

        await db.TaskLabels.IgnoreQueryFilters().Where(tl => tl.TaskId == id).ExecuteDeleteAsync(ct);
        await db.TaskDependencies.IgnoreQueryFilters().Where(d => d.TaskId == id || d.DependsOnTaskId == id).ExecuteDeleteAsync(ct);

        activity.Log(sourceAcc.WorkspaceId, oldProjectId, id, ActivityTypes.TaskMoved, $"Moved task \"{task.Title}\" to another project");
        activity.Log(targetAcc.WorkspaceId, targetProjectId, id, ActivityTypes.TaskMoved, $"Moved task \"{task.Title}\" into this project");
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    public async Task<IReadOnlyList<LabelDto>> SetLabelsAsync(Guid id, SetTaskLabelsRequest r, CancellationToken ct)
    {
        var (task, _) = await access.RequireTaskAsync(id, ProjectPermission.Edit, ct, requireWritable: true);
        var labelIds = r.LabelIds.Distinct().ToList();
        await EnsureLabelsInProjectAsync(task.ProjectId, labelIds, ct);

        await db.TaskLabels.IgnoreQueryFilters().Where(tl => tl.TaskId == id).ExecuteDeleteAsync(ct);
        foreach (var lid in labelIds)
            db.TaskLabels.Add(new TaskLabel { TaskId = id, LabelId = lid });
        await db.SaveChangesAsync(ct);

        return await db.TaskLabels.AsNoTracking()
            .Where(tl => tl.TaskId == id)
            .OrderBy(tl => tl.Label!.Name)
            .Select(tl => new LabelDto(tl.LabelId, tl.Label!.ProjectId, tl.Label.Name, tl.Label.Color, tl.Label.CreatedAt))
            .ToListAsync(ct);
    }

    private async Task EnsureMilestoneInProjectAsync(Guid projectId, Guid? milestoneId, CancellationToken ct)
    {
        if (milestoneId is null) return;
        if (!await db.ProjectMilestones.AnyAsync(m => m.Id == milestoneId && m.ProjectId == projectId, ct))
            throw new BusinessRuleException("The milestone must belong to the same project.", "invalid_milestone");
    }

    private async Task EnsureLabelsInProjectAsync(Guid projectId, IReadOnlyCollection<Guid> labelIds, CancellationToken ct)
    {
        if (labelIds.Count == 0) return;
        var count = await db.ProjectLabels.CountAsync(l => l.ProjectId == projectId && labelIds.Contains(l.Id), ct);
        if (count != labelIds.Count)
            throw new BusinessRuleException("All labels must belong to the same project.", "invalid_label");
    }

    /// <summary>Assignees must be able to work on the project (effective permission ≥ Edit).</summary>
    internal async Task EnsureAssignableAsync(Guid projectId, IReadOnlyCollection<Guid> userIds, CancellationToken ct)
    {
        foreach (var userId in userIds)
        {
            var acc = await access.TryGetProjectAccessAsync(projectId, userId, ct);
            if (acc is null || !acc.Has(ProjectPermission.Edit))
                throw new BusinessRuleException("Assignees must be project members with edit access (or workspace admins).", "assignee_not_eligible");
        }
    }
}
