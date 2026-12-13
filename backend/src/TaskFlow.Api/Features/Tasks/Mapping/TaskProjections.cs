using System.Linq.Expressions;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public static class TaskProjections
{
    public static Expression<Func<TaskItem, TaskRow>> Row(TaskFlowDbContext db) => t => new TaskRow
    {
        Id = t.Id,
        ProjectId = t.ProjectId,
        ProjectName = t.Project!.Name,
        ColumnId = t.ColumnId,
        MilestoneId = t.MilestoneId,
        ArchivedByName = t.ArchivedBy != null ? t.ArchivedBy.FullName : null,
        Title = t.Title,
        Priority = t.Priority,
        Status = t.Status,
        StartDate = t.StartDate,
        DueDate = t.DueDate,
        Position = t.Position,
        IsArchived = t.IsArchived,
        CreatedAt = t.CreatedAt,
        UpdatedAt = t.UpdatedAt,
        CompletedAt = t.CompletedAt,
        Assignees = t.Assignees.OrderBy(a => a.AddedAt)
            .Select(a => new AssigneeRow { UserId = a.UserId, FullName = a.User!.FullName, HasAvatar = a.User.AvatarStorageKey != null })
            .ToList(),
        Labels = t.Labels.OrderBy(l => l.Label!.Name)
            .Select(l => new LabelDto(l.LabelId, l.Label!.ProjectId, l.Label.Name, l.Label.Color, l.Label.CreatedAt))
            .ToList(),
        ChecklistDone = t.ChecklistItems.Count(c => c.IsCompleted),
        ChecklistTotal = t.ChecklistItems.Count(),
        CommentCount = db.TaskComments.Count(c => c.TaskId == t.Id && c.DeletedAt == null),
        AttachmentCount = db.TaskAttachments.Count(a => a.TaskId == t.Id)
    };

    public static UserRefDto ToRef(Guid id, string name, bool hasAvatar) =>
        new(id, name, hasAvatar ? $"/api/v1/users/{id}/avatar" : null);

    public static bool IsOverdue(DateOnly? due, TaskItemStatus status, DateOnly today) =>
        due is { } d && d < today && status is not (TaskItemStatus.Done or TaskItemStatus.Cancelled);

    public static TaskListItemDto ToListItem(TaskRow r, DateOnly today) => new(
        r.Id, r.ProjectId, r.ProjectName, r.ColumnId, r.Title, r.Priority, r.Status, r.StartDate, r.DueDate, r.Position,
        r.IsArchived, IsOverdue(r.DueDate, r.Status, today),
        r.Assignees.Select(a => ToRef(a.UserId, a.FullName, a.HasAvatar)).ToList(),
        r.ChecklistDone, r.ChecklistTotal, r.CommentCount, r.AttachmentCount, r.CreatedAt, r.UpdatedAt, r.CompletedAt,
        r.MilestoneId, r.ArchivedByName, r.Labels);
}
