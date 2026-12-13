using System.Linq.Expressions;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class TaskRow
{
    public Guid Id { get; init; }
    public Guid ProjectId { get; init; }
    public string ProjectName { get; init; } = "";
    public Guid? ColumnId { get; init; }
    public Guid? MilestoneId { get; init; }
    public string? ArchivedByName { get; init; }
    public string Title { get; init; } = "";
    public Priority Priority { get; init; }
    public TaskItemStatus Status { get; init; }
    public DateOnly? StartDate { get; init; }
    public DateOnly? DueDate { get; init; }
    public int Position { get; init; }
    public bool IsArchived { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; init; }
    public DateTime? CompletedAt { get; init; }
    public List<AssigneeRow> Assignees { get; init; } = [];
    public List<LabelDto> Labels { get; init; } = [];
    public int ChecklistDone { get; init; }
    public int ChecklistTotal { get; init; }
    public int CommentCount { get; init; }
    public int AttachmentCount { get; init; }
}
