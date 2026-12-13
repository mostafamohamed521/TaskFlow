using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed record TaskDetailDto(
    Guid Id, Guid ProjectId, string ProjectName, Guid WorkspaceId, Guid? ColumnId, string? ColumnName,
    string Title, string? Description, Priority Priority, TaskItemStatus Status,
    DateOnly? StartDate, DateOnly? DueDate, int Position, int? EstimateMinutes,
    bool IsArchived, DateTime? ArchivedAt, DateTime? CompletedAt, bool IsOverdue, int ProgressPercent,
    UserRefDto CreatedBy, IReadOnlyList<UserRefDto> Assignees, IReadOnlyList<ChecklistItemDto> Checklist,
    IReadOnlyList<DependencyRefDto> DependsOn, IReadOnlyList<DependencyRefDto> Blocks,
    int CommentCount, int AttachmentCount, long TrackedSeconds,
    bool CanEdit, bool CanDelete, DateTime CreatedAt, DateTime UpdatedAt, string RowVersion,
    Guid? MilestoneId = null, string? MilestoneTitle = null, UserRefDto? ArchivedBy = null, IReadOnlyList<LabelDto>? Labels = null);
