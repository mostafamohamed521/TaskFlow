using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

public sealed class UpdateDeliverableRequest
{
    [StringLength(200, MinimumLength = 2)] public string? Title { get; set; }
    [StringLength(4000)] public string? Description { get; set; }
    public string? RowVersion { get; set; }
}
