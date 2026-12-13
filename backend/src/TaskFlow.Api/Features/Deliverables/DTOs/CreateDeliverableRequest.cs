using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

public sealed class CreateDeliverableRequest
{
    [Required, StringLength(200, MinimumLength = 2)] public string Title { get; set; } = string.Empty;
    [StringLength(4000)] public string? Description { get; set; }
}
