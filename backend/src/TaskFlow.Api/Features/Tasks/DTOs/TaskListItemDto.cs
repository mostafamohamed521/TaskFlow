using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed record TaskListItemDto(
    Guid Id, Guid ProjectId, string ProjectName, Guid? ColumnId, string Title, Priority Priority, TaskItemStatus Status,
    DateOnly? StartDate, DateOnly? DueDate, int Position, bool IsArchived, bool IsOverdue,
    IReadOnlyList<UserRefDto> Assignees, int ChecklistDone, int ChecklistTotal, int CommentCount, int AttachmentCount,
    DateTime CreatedAt, DateTime UpdatedAt, DateTime? CompletedAt,
    Guid? MilestoneId = null, string? ArchivedByName = null, IReadOnlyList<LabelDto>? Labels = null);
