using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed class UpdateTimeEntryRequest
{
    public Guid? TaskId { get; set; }
    public bool ClearTask { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    [StringLength(1000)] public string? Description { get; set; }
    public bool? IsBillable { get; set; }
}
