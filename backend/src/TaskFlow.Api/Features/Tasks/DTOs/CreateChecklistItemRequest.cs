using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class CreateChecklistItemRequest
{
    [Required, StringLength(300, MinimumLength = 1)] public string Title { get; set; } = string.Empty;
    [Range(0, 10_000)] public int? Position { get; set; }
}
