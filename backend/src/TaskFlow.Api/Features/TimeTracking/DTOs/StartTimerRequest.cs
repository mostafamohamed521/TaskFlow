using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed class StartTimerRequest
{
    [Required] public Guid? ProjectId { get; set; }
    public Guid? TaskId { get; set; }
    [StringLength(1000)] public string? Description { get; set; }
    public bool IsBillable { get; set; }
}
