using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Gantt;

public sealed class GanttService(TaskFlowDbContext db, ICurrentUser currentUser, IAccessService access, IActivityLogger activity, TimeProvider clock) : IGanttService
{
    public async Task<GanttDto> GetAsync(Guid projectId, CancellationToken ct)
    {
        await access.RequireProjectAsync(projectId, ProjectPermission.View, ct);
        var project = await db.Projects.AsNoTracking().Where(p => p.Id == projectId)
            .Select(p => new { p.Name, p.StartDate, p.DueDate }).FirstAsync(ct);

        var rows = await db.Tasks.AsNoTracking().Where(t => t.ProjectId == projectId && !t.IsArchived)
            .OrderBy(t => t.StartDate ?? t.DueDate).ThenBy(t => t.Id).Take(2000)
            .Select(t => new
            {
                t.Id, t.Title, t.Status, t.Priority, t.StartDate, t.DueDate,
                Done = t.ChecklistItems.Count(c => c.IsCompleted), Total = t.ChecklistItems.Count(),
                Assignees = t.Assignees.Select(a => new { a.UserId, a.User!.FullName, HasAvatar = a.User.AvatarStorageKey != null }).ToList()
            }).ToListAsync(ct);
        var links = await db.TaskDependencies.AsNoTracking().Where(d => d.Task!.ProjectId == projectId)
            .Select(d => new GanttLinkDto(d.TaskId, d.DependsOnTaskId)).ToListAsync(ct);

        var scheduled = rows.Where(r => r.StartDate != null || r.DueDate != null).ToList();
        var tasks = scheduled.Select(r =>
        {
            var start = r.StartDate ?? r.DueDate;
            var end = r.DueDate ?? r.StartDate;
            if (start > end) (start, end) = (end, start);
            return new GanttTaskDto(r.Id, r.Title, r.Status, r.Priority, start, end, r.StartDate is null && r.DueDate is not null,
                ProgressCalculator.TaskPercent(r.Status, r.Done, r.Total),
                r.Assignees.Select(a => TaskProjections.ToRef(a.UserId, a.FullName, a.HasAvatar)).ToList(),
                links.Where(l => l.TaskId == r.Id).Select(l => l.DependsOnTaskId).ToList());
        }).ToList();

        var byId = tasks.ToDictionary(t => t.Id);
        var conflicts = links
            .Where(l => byId.ContainsKey(l.TaskId) && byId.ContainsKey(l.DependsOnTaskId))
            .Where(l => byId[l.TaskId].Start < byId[l.DependsOnTaskId].End)
            .Select(l => new GanttConflictDto(l.TaskId, l.DependsOnTaskId,
                $"\"{byId[l.TaskId].Title}\" starts before \"{byId[l.DependsOnTaskId].Title}\" ends."))
            .ToList();

        var nonCancelled = rows.Count(r => r.Status != TaskItemStatus.Cancelled);
        var done = rows.Count(r => r.Status == TaskItemStatus.Done);
        var starts = tasks.Select(t => t.Start).Append(project.StartDate).Where(d => d is not null).ToList();
        var ends = tasks.Select(t => t.End).Append(project.DueDate).Where(d => d is not null).ToList();

        return new GanttDto(projectId, project.Name, project.StartDate, project.DueDate, ProgressCalculator.Percent(done, nonCancelled),
            starts.Count > 0 ? starts.Min() : null, ends.Count > 0 ? ends.Max() : null, tasks, links, conflicts, rows.Count - scheduled.Count);
    }

    public async Task<IReadOnlyList<DependencyRefDto>> ListDependenciesAsync(Guid taskId, CancellationToken ct)
    {
        await access.RequireTaskAsync(taskId, ProjectPermission.View, ct);
        return await DependsOnAsync(taskId, ct);
    }

    public async Task<IReadOnlyList<DependencyRefDto>> AddDependencyAsync(Guid taskId, Guid dependsOnTaskId, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(taskId, ProjectPermission.Edit, ct, requireWritable: true);
        if (taskId == dependsOnTaskId) throw new BusinessRuleException("A task cannot depend on itself.", "dependency_self");
        var other = await db.Tasks.AsNoTracking().Where(t => t.Id == dependsOnTaskId).Select(t => new { t.ProjectId, t.Title }).FirstOrDefaultAsync(ct);
        if (other is null || other.ProjectId != task.ProjectId)
            throw new BusinessRuleException("Dependencies must link tasks of the same project.", "dependency_cross_project");
        if (await db.TaskDependencies.AnyAsync(d => d.TaskId == taskId && d.DependsOnTaskId == dependsOnTaskId, ct))
            throw new ConflictException("This dependency already exists.", "dependency_exists");

        var edges = await db.TaskDependencies.AsNoTracking().Where(d => d.Task!.ProjectId == task.ProjectId)
            .Select(d => new { d.TaskId, d.DependsOnTaskId }).ToListAsync(ct);
        if (DependencyGraph.WouldCreateCycle(edges.Select(e => (e.TaskId, e.DependsOnTaskId)), taskId, dependsOnTaskId))
            throw new BusinessRuleException("This dependency would create a cycle.", "dependency_cycle");

        db.TaskDependencies.Add(new TaskDependency
        {
            TaskId = taskId, DependsOnTaskId = dependsOnTaskId, CreatedAt = clock.GetUtcNow().UtcDateTime, CreatedById = currentUser.UserId
        });
        activity.Log(acc.WorkspaceId, task.ProjectId, taskId, ActivityTypes.DependencyAdded, $"Now depends on \"{other.Title}\"", new { dependsOnTaskId });
        await db.SaveChangesAsync(ct);
        return await DependsOnAsync(taskId, ct);
    }

    public async Task RemoveDependencyAsync(Guid taskId, Guid dependsOnTaskId, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(taskId, ProjectPermission.Edit, ct, requireWritable: true);
        var row = await db.TaskDependencies.FirstOrDefaultAsync(d => d.TaskId == taskId && d.DependsOnTaskId == dependsOnTaskId, ct)
                  ?? throw new NotFoundException("Dependency");
        db.TaskDependencies.Remove(row);
        activity.Log(acc.WorkspaceId, task.ProjectId, taskId, ActivityTypes.DependencyRemoved, "Removed a dependency", new { dependsOnTaskId });
        await db.SaveChangesAsync(ct);
    }

    private Task<List<DependencyRefDto>> DependsOnAsync(Guid taskId, CancellationToken ct) =>
        db.TaskDependencies.AsNoTracking().Where(d => d.TaskId == taskId)
            .Select(d => new DependencyRefDto(d.DependsOnTaskId, d.DependsOnTask!.Title, d.DependsOnTask.Status)).ToListAsync(ct);
}
