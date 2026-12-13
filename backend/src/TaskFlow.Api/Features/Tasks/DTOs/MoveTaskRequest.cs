using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class MoveTaskRequest
{
    [Required] public Guid? ColumnId { get; set; }
    [Required, Range(0, 100_000)] public int? Position { get; set; }
    public string? RowVersion { get; set; }
}
