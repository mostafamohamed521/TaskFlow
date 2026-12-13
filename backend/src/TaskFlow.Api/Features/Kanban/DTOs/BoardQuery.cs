using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

public sealed class BoardQuery
{
    public Guid? AssigneeId { get; set; }
    public Priority? Priority { get; set; }
    [StringLength(200)] public string? Search { get; set; }
}
