using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class UpdateChecklistItemRequest
{
    [StringLength(300, MinimumLength = 1)] public string? Title { get; set; }
    public bool? IsCompleted { get; set; }
}
