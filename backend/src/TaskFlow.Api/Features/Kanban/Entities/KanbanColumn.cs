using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

/// <summary>
/// Board column. A column MAY map to a <see cref="TaskItemStatus"/>:
/// moving a card into a mapped column sets the task status; changing a task status moves the card
/// to the first column mapped to that status. Unmapped columns (e.g. "Backlog") keep the task status unchanged.
/// </summary>
public sealed class KanbanColumn
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Position { get; set; }

    /// <summary>New tasks without an explicit column land here. Exactly one per project.</summary>
    public bool IsDefault { get; set; }
    public TaskItemStatus? MappedStatus { get; set; }
    public int? WipLimit { get; set; }
    public bool EnforceWipLimit { get; set; }
    public string? Color { get; set; }
    public DateTime CreatedAt { get; set; }
}
