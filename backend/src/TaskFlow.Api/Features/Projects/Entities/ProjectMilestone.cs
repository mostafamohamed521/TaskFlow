using TaskFlow.Api.Common.Interfaces;

namespace TaskFlow.Api.Features.Projects;

public enum MilestoneStatus
{
    Upcoming = 0,
    InProgress = 1,
    Completed = 2,
    Missed = 3
}

public sealed class ProjectMilestone : IHasRowVersion, IHasTimestamps
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateOnly? DueDate { get; set; }
    public MilestoneStatus Status { get; set; } = MilestoneStatus.Upcoming;
    public bool ShareWithClient { get; set; }
    public Guid CreatedById { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
