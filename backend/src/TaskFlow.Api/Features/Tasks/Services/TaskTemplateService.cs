using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public interface ITaskTemplateService
{
    Task<IReadOnlyList<TaskTemplateDto>> ListAsync(Guid workspaceId, CancellationToken ct);
    Task<TaskTemplateDto> CreateAsync(Guid workspaceId, CreateTaskTemplateRequest r, CancellationToken ct);
    Task<TaskTemplateDto> UpdateAsync(Guid templateId, UpdateTaskTemplateRequest r, CancellationToken ct);
    Task DeleteAsync(Guid templateId, CancellationToken ct);
    Task<TaskDetailDto> CreateTaskFromTemplateAsync(Guid projectId, Guid templateId, CreateFromTemplateRequest? r, CancellationToken ct);
}

public sealed class TaskTemplateService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IAccessService access,
    ITaskService tasks,
    IActivityLogger activity,
    TimeProvider clock) : ITaskTemplateService
{
    public async Task<IReadOnlyList<TaskTemplateDto>> ListAsync(Guid workspaceId, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(workspaceId, WorkspaceAction.View, ct);
        var rows = await db.TaskTemplates.AsNoTracking()
            .Where(t => t.WorkspaceId == workspaceId)
            .OrderBy(t => t.Name)
            .ToListAsync(ct);
        return rows.Select(ToDto).ToList();
    }

    public async Task<TaskTemplateDto> CreateAsync(Guid workspaceId, CreateTaskTemplateRequest r, CancellationToken ct)
    {
        await access.RequireWorkspaceAsync(workspaceId, WorkspaceAction.CreateProject, ct, requireActive: true);
        var items = CleanItems(r.ChecklistItems);
        var entity = new TaskTemplate
        {
            Id = Guid.CreateVersion7(),
            WorkspaceId = workspaceId,
            Name = r.Name.Trim(),
            Title = r.Title.Trim(),
            Description = TextNormalizer.CleanOptional(r.Description),
            DefaultPriority = r.DefaultPriority ?? Priority.Medium,
            EstimateMinutes = r.EstimateMinutes,
            ChecklistJson = items.Count > 0 ? JsonSerializer.Serialize(items) : null,
            CreatedById = currentUser.UserId,
            CreatedAt = clock.GetUtcNow().UtcDateTime
        };
        db.TaskTemplates.Add(entity);
        await db.SaveChangesAsync(ct);
        return ToDto(entity);
    }

    public async Task<TaskTemplateDto> UpdateAsync(Guid templateId, UpdateTaskTemplateRequest r, CancellationToken ct)
    {
        var entity = await db.TaskTemplates.FirstOrDefaultAsync(t => t.Id == templateId, ct) ?? throw new NotFoundException("Task template");
        await access.RequireWorkspaceAsync(entity.WorkspaceId, WorkspaceAction.CreateProject, ct, requireActive: true);
        if (r.Name is not null) entity.Name = r.Name.Trim();
        if (r.Title is not null) entity.Title = r.Title.Trim();
        if (r.Description is not null) entity.Description = TextNormalizer.CleanOptional(r.Description);
        if (r.DefaultPriority is { } p) entity.DefaultPriority = p;
        if (r.ClearEstimate) entity.EstimateMinutes = null; else if (r.EstimateMinutes is { } est) entity.EstimateMinutes = est;
        if (r.ChecklistItems is not null)
        {
            var items = CleanItems(r.ChecklistItems);
            entity.ChecklistJson = items.Count > 0 ? JsonSerializer.Serialize(items) : null;
        }
        await db.SaveChangesAsync(ct);
        return ToDto(entity);
    }

    public async Task DeleteAsync(Guid templateId, CancellationToken ct)
    {
        var entity = await db.TaskTemplates.FirstOrDefaultAsync(t => t.Id == templateId, ct) ?? throw new NotFoundException("Task template");
        await access.RequireWorkspaceAsync(entity.WorkspaceId, WorkspaceAction.CreateProject, ct, requireActive: true);
        db.TaskTemplates.Remove(entity);
        await db.SaveChangesAsync(ct);
    }

    public async Task<TaskDetailDto> CreateTaskFromTemplateAsync(Guid projectId, Guid templateId, CreateFromTemplateRequest? r, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(projectId, ProjectPermission.Edit, ct, requireWritable: true);
        var template = await db.TaskTemplates.AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == templateId && t.WorkspaceId == acc.WorkspaceId, ct)
            ?? throw new NotFoundException("Task template");

        var created = await tasks.CreateAsync(projectId, new CreateTaskRequest
        {
            Title = template.Title,
            Description = template.Description,
            Priority = template.DefaultPriority,
            EstimateMinutes = template.EstimateMinutes,
            ColumnId = r?.ColumnId,
            MilestoneId = r?.MilestoneId,
            DueDate = r?.DueDate
        }, ct);

        var checklist = DeserializeItems(template.ChecklistJson);
        if (checklist.Count > 0)
        {
            var now = clock.GetUtcNow().UtcDateTime;
            for (var i = 0; i < checklist.Count; i++)
            {
                db.TaskChecklistItems.Add(new TaskChecklistItem
                {
                    Id = Guid.CreateVersion7(),
                    TaskId = created.Id,
                    Title = checklist[i],
                    Position = i,
                    CreatedAt = now
                });
            }
            activity.Log(acc.WorkspaceId, projectId, created.Id, ActivityTypes.ChecklistChanged, $"Added {checklist.Count} checklist item(s) from template \"{template.Name}\"");
            await db.SaveChangesAsync(ct);
        }

        return await tasks.GetAsync(created.Id, ct);
    }

    private static List<string> CleanItems(IReadOnlyList<string>? raw) =>
        (raw ?? []).Select(s => s?.Trim()).Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s!).ToList();

    private static List<string> DeserializeItems(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? []; }
        catch { return []; }
    }

    private static TaskTemplateDto ToDto(TaskTemplate t) => new(
        t.Id, t.WorkspaceId, t.Name, t.Title, t.Description, t.DefaultPriority, t.EstimateMinutes,
        DeserializeItems(t.ChecklistJson), t.CreatedAt, t.UpdatedAt);
}
