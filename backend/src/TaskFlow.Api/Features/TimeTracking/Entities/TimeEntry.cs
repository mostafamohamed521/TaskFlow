using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed class TimeEntry : IHasTimestamps
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public ApplicationUser? User { get; set; }
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public Guid? TaskId { get; set; }
    public TaskItem? Task { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime EndedAt { get; set; }

    /// <summary>Worked seconds. For timer entries this excludes paused time, so it can be less than EndedAt-StartedAt.</summary>
    public long DurationSeconds { get; set; }
    public string? Description { get; set; }
    public bool IsBillable { get; set; }
    public TimeEntrySource Source { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
