using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

public sealed class KanbanService(TaskFlowDbContext db, IAccessService access, IActivityLogger activity, TimeProvider clock) : IKanbanService
{
    public async Task<KanbanBoardDto> GetBoardAsync(Guid projectId, BoardQuery query, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(projectId, ProjectPermission.View, ct);
        var projectName = await db.Projects.Where(p => p.Id == projectId).Select(p => p.Name).FirstAsync(ct);
        var columns = await ListColumnsCoreAsync(projectId, ct);

        var tasks = db.Tasks.AsNoTracking().Where(t => t.ProjectId == projectId && !t.IsArchived);
        if (query.AssigneeId is { } a) tasks = tasks.Where(t => t.Assignees.Any(x => x.UserId == a));
        if (query.Priority is { } p) tasks = tasks.Where(t => t.Priority == p);
        if (!string.IsNullOrWhiteSpace(query.Search)) { var s = query.Search.Trim(); tasks = tasks.Where(t => t.Title.Contains(s)); }

        var rows = await tasks.OrderBy(t => t.Position).ThenBy(t => t.Id).Take(2000)
            .Select(TaskProjections.Row(db)).ToListAsync(ct);
        var today = clock.TodayUtc();

        var board = columns.Select(c => new KanbanBoardColumnDto(c,
            rows.Where(r => r.ColumnId == c.Id).Select(r => new KanbanCardDto(r.Id, r.Title, r.Priority, r.Status, r.DueDate, r.Position,
                TaskProjections.IsOverdue(r.DueDate, r.Status, today),
                r.Assignees.Select(x => TaskProjections.ToRef(x.UserId, x.FullName, x.HasAvatar)).ToList(),
                r.ChecklistDone, r.ChecklistTotal, r.CommentCount, r.AttachmentCount)).ToList())).ToList();

        return new KanbanBoardDto(projectId, projectName, !acc.IsWritable || !acc.Has(ProjectPermission.Edit), board);
    }

    public async Task<IReadOnlyList<KanbanColumnDto>> ListColumnsAsync(Guid projectId, CancellationToken ct)
    {
        await access.RequireProjectAsync(projectId, ProjectPermission.View, ct);
        return await ListColumnsCoreAsync(projectId, ct);
    }

    private Task<List<KanbanColumnDto>> ListColumnsCoreAsync(Guid projectId, CancellationToken ct) =>
        db.KanbanColumns.AsNoTracking().Where(c => c.ProjectId == projectId)
            .OrderBy(c => c.Position).ThenBy(c => c.Id)
            .Select(c => new KanbanColumnDto(c.Id, c.ProjectId, c.Name, c.Position, c.IsDefault, c.MappedStatus, c.WipLimit,
                db.Tasks.Count(t => t.ColumnId == c.Id && !t.IsArchived), c.EnforceWipLimit, c.Color))
            .ToListAsync(ct);

    public async Task<KanbanColumnDto> CreateColumnAsync(Guid projectId, CreateColumnRequest r, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(projectId, ProjectPermission.Manage, ct, requireWritable: true);
        var columns = await db.KanbanColumns.Where(c => c.ProjectId == projectId).OrderBy(c => c.Position).ThenBy(c => c.Id).ToListAsync(ct);
        if (columns.Count >= 30) throw new BusinessRuleException("A board can have at most 30 columns.", "too_many_columns");
        var name = r.Name.Trim();
        if (columns.Any(c => string.Equals(c.Name, name, StringComparison.OrdinalIgnoreCase)))
            throw new ConflictException("A column with this name already exists.", "duplicate_column");

        var column = new KanbanColumn
        {
            Id = Guid.CreateVersion7(), ProjectId = projectId, Name = name, MappedStatus = r.MappedStatus, WipLimit = r.WipLimit,
            EnforceWipLimit = r.EnforceWipLimit, Color = r.Color?.Trim(),
            IsDefault = r.IsDefault || columns.Count == 0, CreatedAt = clock.GetUtcNow().UtcDateTime
        };
        var index = Math.Clamp(r.Position ?? columns.Count, 0, columns.Count);
        columns.Insert(index, column);
        for (var i = 0; i < columns.Count; i++) columns[i].Position = i;
        if (column.IsDefault) foreach (var c in columns.Where(c => c != column)) c.IsDefault = false;
        db.KanbanColumns.Add(column);
        activity.Log(acc.WorkspaceId, projectId, null, ActivityTypes.ProjectUpdated, $"Added board column \"{name}\"");
        await db.SaveChangesAsync(ct);
        return (await ListColumnsCoreAsync(projectId, ct)).First(c => c.Id == column.Id);
    }

    public async Task<KanbanColumnDto> UpdateColumnAsync(Guid columnId, UpdateColumnRequest r, CancellationToken ct)
    {
        var projectId = await db.KanbanColumns.Where(c => c.Id == columnId).Select(c => (Guid?)c.ProjectId).FirstOrDefaultAsync(ct)
                        ?? throw new NotFoundException("Column");
        await access.RequireProjectAsync(projectId, ProjectPermission.Manage, ct, requireWritable: true);
        var columns = await db.KanbanColumns.Where(c => c.ProjectId == projectId).OrderBy(c => c.Position).ThenBy(c => c.Id).ToListAsync(ct);
        var column = columns.First(c => c.Id == columnId);

        if (r.Name is not null)
        {
            var name = r.Name.Trim();
            if (columns.Any(c => c.Id != columnId && string.Equals(c.Name, name, StringComparison.OrdinalIgnoreCase)))
                throw new ConflictException("A column with this name already exists.", "duplicate_column");
            column.Name = name;
        }
        if (r.ClearMappedStatus) column.MappedStatus = null; else if (r.MappedStatus is { } ms) column.MappedStatus = ms;
        if (r.ClearWipLimit) column.WipLimit = null; else if (r.WipLimit is { } w) column.WipLimit = w;
        if (r.EnforceWipLimit is { } enf) column.EnforceWipLimit = enf;
        if (r.ClearColor) column.Color = null; else if (r.Color is not null) column.Color = r.Color.Trim();
        if (r.IsDefault == true) foreach (var c in columns) c.IsDefault = c.Id == columnId;
        else if (r.IsDefault == false && column.IsDefault)
            throw new BusinessRuleException("A board needs a default column. Mark another column as default instead.", "default_column_required");
        if (r.Position is { } pos)
        {
            columns.Remove(column);
            columns.Insert(Math.Clamp(pos, 0, columns.Count), column);
            for (var i = 0; i < columns.Count; i++) columns[i].Position = i;
        }
        await db.SaveChangesAsync(ct);
        return (await ListColumnsCoreAsync(projectId, ct)).First(c => c.Id == columnId);
    }

    public async Task DeleteColumnAsync(Guid columnId, Guid? moveTasksTo, CancellationToken ct)
    {
        var projectId = await db.KanbanColumns.Where(c => c.Id == columnId).Select(c => (Guid?)c.ProjectId).FirstOrDefaultAsync(ct)
                        ?? throw new NotFoundException("Column");
        var acc = await access.RequireProjectAsync(projectId, ProjectPermission.Manage, ct, requireWritable: true);
        var columns = await db.KanbanColumns.Where(c => c.ProjectId == projectId).OrderBy(c => c.Position).ThenBy(c => c.Id).ToListAsync(ct);
        if (columns.Count <= 1) throw new BusinessRuleException("A board must keep at least one column.", "last_column");
        var column = columns.First(c => c.Id == columnId);
        var remaining = columns.Where(c => c.Id != columnId).ToList();

        KanbanColumn target;
        if (moveTasksTo is { } dest)
            target = remaining.FirstOrDefault(c => c.Id == dest) ?? throw new BusinessRuleException("The destination column must belong to the same project.", "invalid_column");
        else
            target = remaining.FirstOrDefault(c => c.IsDefault) ?? remaining[0];

        // Includes archived and soft-deleted tasks so no row is left pointing at the deleted column.
        var moving = await db.Tasks.IgnoreQueryFilters().Where(t => t.ColumnId == columnId).OrderBy(t => t.Position).ThenBy(t => t.Id).ToListAsync(ct);
        var targetCount = await db.Tasks.CountAsync(t => t.ColumnId == target.Id && !t.IsArchived, ct);
        var now = clock.GetUtcNow().UtcDateTime;
        foreach (var t in moving)
        {
            t.ColumnId = target.Id;
            if (!t.IsArchived && t.DeletedAt is null) t.Position = targetCount++;
            if (target.MappedStatus is { } s) TaskStatusRules.Apply(t, s, now);
        }

        if (column.IsDefault) (remaining.FirstOrDefault(c => c.Id == target.Id) ?? remaining[0]).IsDefault = true;
        for (var i = 0; i < remaining.Count; i++) remaining[i].Position = i;

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.SaveChangesAsync(ct);   // move tasks first (FK is restrict)
        db.KanbanColumns.Remove(column);
        activity.Log(acc.WorkspaceId, projectId, null, ActivityTypes.ProjectUpdated, $"Removed board column \"{column.Name}\" ({moving.Count} task(s) moved to \"{target.Name}\")");
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task<KanbanBoardDto> ReorderAsync(Guid projectId, ReorderBoardRequest r, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(projectId, ProjectPermission.Edit, ct, requireWritable: true);
        var columns = await db.KanbanColumns.Where(c => c.ProjectId == projectId).ToListAsync(ct);
        var columnIds = columns.Select(c => c.Id).ToList();

        if (r.ColumnOrder is { Count: > 0 } order)
        {
            if (!acc.Has(ProjectPermission.Manage)) throw new ForbiddenException("Only project managers can reorder columns.");
            if (!KanbanOrdering.IsPermutationOf(order, columnIds))
                throw new ValidationAppException("columnOrder", "columnOrder must list every column of the project exactly once.");
            for (var i = 0; i < order.Count; i++) columns.First(c => c.Id == order[i]).Position = i;
        }

        var entries = r.Columns ?? [];
        if (entries.Count > 0)
        {
            if (entries.Any(e => !columnIds.Contains(e.ColumnId!.Value)) || entries.Select(e => e.ColumnId).Distinct().Count() != entries.Count)
                throw new ValidationAppException("columns", "Each column must belong to the project and appear once.");
            var allIds = entries.SelectMany(e => e.TaskIds).ToList();
            if (allIds.Distinct().Count() != allIds.Count)
                throw new ValidationAppException("columns", "A task can only appear once.");

            var listedColumnIds = entries.Select(e => e.ColumnId!.Value).ToList();
            var tracked = await db.Tasks
                .Where(t => t.ProjectId == projectId && !t.IsArchived && (allIds.Contains(t.Id) || (t.ColumnId != null && listedColumnIds.Contains(t.ColumnId.Value))))
                .ToListAsync(ct);

            if (allIds.Except(tracked.Select(t => t.Id)).Any())
                throw new ValidationAppException("columns", "Every task must be an active task of this project.");
            var unlisted = tracked.Where(t => !allIds.Contains(t.Id)).ToList();
            if (unlisted.Count > 0)
                throw new ConflictException("The board changed since it was loaded. Reload and try again.", "stale_board");

            var now = clock.GetUtcNow().UtcDateTime;
            var sourceColumnsToCompact = new HashSet<Guid>();
            var moved = 0;
            foreach (var entry in entries)
            {
                var column = columns.First(c => c.Id == entry.ColumnId);
                if (column.EnforceWipLimit && column.WipLimit is > 0 && entry.TaskIds.Count > column.WipLimit.Value)
                    throw new BusinessRuleException($"Column \"{column.Name}\" has reached its WIP limit of {column.WipLimit}.", "wip_limit_exceeded");
                for (var i = 0; i < entry.TaskIds.Count; i++)
                {
                    var task = tracked.First(t => t.Id == entry.TaskIds[i]);
                    if (task.ColumnId != column.Id)
                    {
                        if (task.ColumnId is { } old && !listedColumnIds.Contains(old)) sourceColumnsToCompact.Add(old);
                        task.ColumnId = column.Id;
                        if (column.MappedStatus is { } s) TaskStatusRules.Apply(task, s, now);
                        moved++;
                    }
                    task.Position = i;
                }
            }

            // Columns that lost a card but were not sent: renumber them so positions stay contiguous.
            foreach (var colId in sourceColumnsToCompact)
            {
                var rest = await db.Tasks.Where(t => t.ColumnId == colId && !t.IsArchived && !allIds.Contains(t.Id))
                    .OrderBy(t => t.Position).ThenBy(t => t.Id).ToListAsync(ct);
                for (var i = 0; i < rest.Count; i++) rest[i].Position = i;
            }
            if (moved > 0) activity.Log(acc.WorkspaceId, projectId, null, ActivityTypes.TaskMoved, $"Reorganized the board ({moved} card(s) moved)");
        }

        await db.SaveChangesAsync(ct); // single SaveChanges => atomic
        return await GetBoardAsync(projectId, new BoardQuery(), ct);
    }

    public async Task<(Guid? ColumnId, int Position, TaskItemStatus Status)> ResolveNewTaskPlacementAsync(
        Guid projectId, Guid? columnId, TaskItemStatus? status, CancellationToken ct)
    {
        var columns = await db.KanbanColumns.AsNoTracking().Where(c => c.ProjectId == projectId)
            .OrderBy(c => c.Position).ThenBy(c => c.Id).ToListAsync(ct);

        KanbanColumn? column;
        if (columnId is { } id)
            column = columns.FirstOrDefault(c => c.Id == id) ?? throw new BusinessRuleException("The column does not belong to this project.", "invalid_column");
        else if (status is { } s)
            column = columns.FirstOrDefault(c => c.MappedStatus == s) ?? columns.FirstOrDefault(c => c.IsDefault) ?? columns.FirstOrDefault();
        else
            column = columns.FirstOrDefault(c => c.IsDefault) ?? columns.FirstOrDefault();

        var effective = column?.MappedStatus ?? status ?? TaskItemStatus.Todo;
        if (column is null) return (null, 0, effective);
        var position = await db.Tasks.CountAsync(t => t.ColumnId == column.Id && !t.IsArchived, ct);
        return (column.Id, position, effective);
    }

    public async Task<bool> MoveTrackedTaskAsync(TaskItem task, Guid targetColumnId, int targetIndex, CancellationToken ct)
    {
        var target = await db.KanbanColumns.FirstOrDefaultAsync(c => c.Id == targetColumnId && c.ProjectId == task.ProjectId, ct)
                     ?? throw new BusinessRuleException("The column does not belong to this task's project.", "invalid_column");
        var sameColumn = task.ColumnId == targetColumnId;

        var affected = await db.Tasks
            .Where(t => t.ProjectId == task.ProjectId && !t.IsArchived && t.Id != task.Id &&
                        (t.ColumnId == targetColumnId || (task.ColumnId != null && t.ColumnId == task.ColumnId)))
            .ToListAsync(ct);

        var sourceOrder = affected.Where(t => t.ColumnId == task.ColumnId).OrderBy(t => t.Position).ThenBy(t => t.Id).Select(t => t.Id).ToList();
        var targetOrder = affected.Where(t => t.ColumnId == targetColumnId).OrderBy(t => t.Position).ThenBy(t => t.Id).Select(t => t.Id).ToList();
        if (!sameColumn && target.EnforceWipLimit && target.WipLimit is > 0 && targetOrder.Count >= target.WipLimit.Value)
            throw new BusinessRuleException($"Column \"{target.Name}\" has reached its WIP limit of {target.WipLimit}.", "wip_limit_exceeded");
        var result = KanbanOrdering.Move(sourceOrder, targetOrder, task.Id, targetIndex, sameColumn);

        var all = affected.Append(task).ToDictionary(t => t.Id);
        var changed = task.ColumnId != targetColumnId || task.Position != result.TargetOrder.ToList().IndexOf(task.Id);
        if (!sameColumn)
            for (var i = 0; i < result.SourceOrder.Count; i++) all[result.SourceOrder[i]].Position = i;
        for (var i = 0; i < result.TargetOrder.Count; i++) all[result.TargetOrder[i]].Position = i;

        task.ColumnId = targetColumnId;
        if (target.MappedStatus is { } s && TaskStatusRules.Apply(task, s, clock.GetUtcNow().UtcDateTime)) changed = true;
        return changed;
    }

    public async Task<bool> ChangeStatusTrackedAsync(TaskItem task, TaskItemStatus status, CancellationToken ct)
    {
        if (!TaskStatusRules.Apply(task, status, clock.GetUtcNow().UtcDateTime)) return false;

        var columns = await db.KanbanColumns.AsNoTracking().Where(c => c.ProjectId == task.ProjectId)
            .OrderBy(c => c.Position).ThenBy(c => c.Id).ToListAsync(ct);
        var current = columns.FirstOrDefault(c => c.Id == task.ColumnId);
        // Card stays in an unmapped column, or a column already mapped to the new status.
        if (current is not null && (current.MappedStatus is null || current.MappedStatus == status)) return true;
        var target = columns.FirstOrDefault(c => c.MappedStatus == status);
        if (target is null || task.IsArchived) return true;

        var targetCount = await db.Tasks.CountAsync(t => t.ColumnId == target.Id && !t.IsArchived && t.Id != task.Id, ct);
        await MoveTrackedTaskAsync(task, target.Id, targetCount, ct);
        return true;
    }

    public async Task CompactColumnAsync(Guid? columnId, Guid excludeTaskId, CancellationToken ct)
    {
        if (columnId is null) return;
        var rest = await db.Tasks.Where(t => t.ColumnId == columnId && !t.IsArchived && t.Id != excludeTaskId)
            .OrderBy(t => t.Position).ThenBy(t => t.Id).ToListAsync(ct);
        for (var i = 0; i < rest.Count; i++) rest[i].Position = i;
    }
}
