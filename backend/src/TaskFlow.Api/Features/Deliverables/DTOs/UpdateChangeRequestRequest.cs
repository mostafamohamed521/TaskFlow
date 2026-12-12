using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

public sealed class UpdateChangeRequestRequest
{
    [Required] public ChangeRequestStatus? Status { get; set; }
    [StringLength(2000)] public string? ResolutionNote { get; set; }
}
