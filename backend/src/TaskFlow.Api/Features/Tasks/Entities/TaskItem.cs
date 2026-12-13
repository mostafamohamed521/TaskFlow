using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class TaskItem : IHasRowVersion, IHasTimestamps
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public Guid? ColumnId { get; set; }
    public KanbanColumn? Column { get; set; }
    public Guid? MilestoneId { get; set; }
    public ProjectMilestone? Milestone { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Priority Priority { get; set; } = Priority.Medium;
    public TaskItemStatus Status { get; set; } = TaskItemStatus.Todo;
    public DateOnly? StartDate { get; set; }
    public DateOnly? DueDate { get; set; }

    /// <summary>0-based position inside <see cref="ColumnId"/>; kept contiguous by the Kanban service.</summary>
    public int Position { get; set; }
    public int? EstimateMinutes { get; set; }
    public Guid CreatedById { get; set; }
    public ApplicationUser? CreatedBy { get; set; }
    public bool IsArchived { get; set; }
    public DateTime? ArchivedAt { get; set; }
    public Guid? ArchivedById { get; set; }
    public ApplicationUser? ArchivedBy { get; set; }
    public DateTime? CompletedAt { get; set; }

    /// <summary>Soft delete marker. Soft-deleted tasks are hidden by a global query filter.</summary>
    public DateTime? DeletedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public byte[] RowVersion { get; set; } = [];

    public List<TaskAssignee> Assignees { get; set; } = [];
    public List<TaskChecklistItem> ChecklistItems { get; set; } = [];
    public List<TaskLabel> Labels { get; set; } = [];
}
