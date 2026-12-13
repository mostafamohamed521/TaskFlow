using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Ai;

/// <summary>Trusted SQL-backed project context; n8n never reads the database directly.</summary>
public sealed class AiProjectService(
    TaskFlowDbContext db, IAccessService access, ITaskService tasks, AiN8nClient n8n,
    TimeProvider clock)
{
    public async Task<AiTaskGenerationResult> GenerateAsync(Guid projectId, GenerateTasksRequest request, CancellationToken ct)
    {
        await access.RequireProjectAsync(projectId, ProjectPermission.Edit, ct, requireWritable: true);
        var project = await db.Projects.AsNoTracking().Where(p => p.Id == projectId)
            .Select(p => new { p.Name, p.Description }).SingleAsync(ct);
        var description = string.IsNullOrWhiteSpace(request.Description) ? project.Description : request.Description.Trim();
        if (string.IsNullOrWhiteSpace(description) || description.Length < 10)
            throw new ValidationAppException("description", "Add a project description of at least 10 characters.");
        return await n8n.GenerateAsync(new { description, projectName = project.Name }, ct);
    }

    public async Task<AiProjectInsight> SummaryAsync(Guid projectId, CancellationToken ct)
    {
        await access.RequireProjectAsync(projectId, ProjectPermission.View, ct);
        var project = await db.Projects.AsNoTracking().Where(p => p.Id == projectId)
            .Select(p => new { p.Id, p.Name, p.Description, p.DueDate }).SingleAsync(ct);
        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var all = db.Tasks.AsNoTracking().Where(t => t.ProjectId == projectId && !t.IsArchived && t.Status != TaskItemStatus.Cancelled);
        var total = await all.CountAsync(ct);
        var completed = await all.CountAsync(t => t.Status == TaskItemStatus.Done, ct);
        var inProgress = await all.CountAsync(t => t.Status == TaskItemStatus.InProgress || t.Status == TaskItemStatus.InReview, ct);
        var overdue = await all.CountAsync(t => t.DueDate != null && t.DueDate < today && t.Status != TaskItemStatus.Done, ct);
        // Send only bounded, non-private project/task metadata. No user names, emails, comments, attachments or client content.
        var details = await all.OrderByDescending(t => t.Priority).ThenBy(t => t.DueDate)
            .Select(t => new { t.Title, t.Status, t.Priority, t.DueDate, t.EstimateMinutes })
            .Take(60).ToListAsync(ct);
        return await n8n.SummarizeAsync(new
        {
            projectId = project.Id, name = project.Name, description = project.Description ?? "",
            dueDate = project.DueDate, totalTasks = total, completedTasks = completed,
            inProgressTasks = inProgress, overdueTasks = overdue,
            tasks = details.Select(t => new { title = t.Title, status = t.Status.ToString(), priority = t.Priority.ToString(), dueDate = t.DueDate, estimatedHours = (t.EstimateMinutes ?? 0) / 60.0 })
        }, ct);
    }

    public async Task<IReadOnlyList<TaskDetailDto>> ApplyAsync(Guid projectId, ApplyAiTasksRequest request, CancellationToken ct)
    {
        await access.RequireProjectAsync(projectId, ProjectPermission.Edit, ct, requireWritable: true);
        if (request.Tasks is not { Count: > 0 and <= 15 })
            throw new ValidationAppException("tasks", "Choose between 1 and 15 tasks to save.");
        foreach (var item in request.Tasks)
        {
            if (string.IsNullOrWhiteSpace(item.Title) || item.Title.Length > 180 ||
                item.Description.Length > 800 || !Enum.IsDefined(item.Priority) ||
                item.EstimatedHours is < 0.5m or > 160m)
                throw new ValidationAppException("tasks", "One or more suggestions contain invalid values.");
        }
        // The existing TaskService owns permissions, Kanban placement, activity logging and notifications.
        // A transaction prevents a partially saved batch if one task fails.
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var created = new List<TaskDetailDto>();
        foreach (var item in request.Tasks)
        {
            var minutes = (int)decimal.Round(item.EstimatedHours * 60m, 0, MidpointRounding.AwayFromZero);
            created.Add(await tasks.CreateAsync(projectId, new CreateTaskRequest
            {
                Title = item.Title, Description = item.Description,
                Priority = item.Priority, EstimateMinutes = minutes
            }, ct));
        }
        await tx.CommitAsync(ct);
        return created;
    }
}
