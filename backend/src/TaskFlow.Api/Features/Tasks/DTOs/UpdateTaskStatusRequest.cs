using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class UpdateTaskStatusRequest
{
    [Required] public TaskItemStatus? Status { get; set; }
    public string? RowVersion { get; set; }
}
