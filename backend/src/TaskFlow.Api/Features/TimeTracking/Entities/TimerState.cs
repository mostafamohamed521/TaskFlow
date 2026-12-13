using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.TimeTracking;

/// <summary>
/// Durable active timer. The primary key IS the UserId, so the database itself guarantees
/// at most one active timer per user even under concurrent start requests.
/// </summary>
public sealed class TimerState : IHasRowVersion
{
    public Guid UserId { get; set; }
    public ApplicationUser? User { get; set; }
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public Guid? TaskId { get; set; }
    public TaskItem? Task { get; set; }
    public string? Description { get; set; }
    public bool IsBillable { get; set; }
    public TimerStatus Status { get; set; }

    /// <summary>When the timer was first started.</summary>
    public DateTime StartedAt { get; set; }

    /// <summary>Start of the current running segment; null while paused.</summary>
    public DateTime? RunningSince { get; set; }

    /// <summary>Seconds accumulated in previous (closed) running segments.</summary>
    public long AccumulatedSeconds { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
