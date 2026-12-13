using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

public sealed class ReorderColumnEntry
{
    [Required] public Guid? ColumnId { get; set; }

    /// <summary>Complete, ordered list of the (non-archived) task ids that must be in this column.</summary>
    [Required, MaxLength(1000)] public List<Guid> TaskIds { get; set; } = [];
}
