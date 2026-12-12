using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed class SwitchTimerRequest
{
    public Guid? ProjectId { get; set; }
    public Guid? TaskId { get; set; }
    public bool ClearTask { get; set; }
    [StringLength(500)] public string? Description { get; set; }
    public bool? IsBillable { get; set; }
}
