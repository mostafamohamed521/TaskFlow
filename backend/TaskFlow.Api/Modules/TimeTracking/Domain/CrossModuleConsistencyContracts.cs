namespace TaskFlow.Api.Modules.TimeTracking.Domain;

public enum TaskLifecycleState
{
    Active = 0,
    Archived = 1
}

public enum ProjectLifecycleState
{
    Active = 0,
    Archived = 1
}

public sealed record TaskReferenceSnapshot
{
    public required Guid TaskId { get; init; }
    public required Guid ProjectId { get; init; }
    public required TaskLifecycleState LifecycleState { get; init; }
    public Guid? AssigneeUserId { get; init; }
}

public sealed record ProjectLifecycleSnapshot
{
    public required Guid ProjectId { get; init; }
    public required ProjectLifecycleState LifecycleState { get; init; }
    public DateTimeOffset? ArchivedAtUtc { get; init; }
}

public sealed record ConsistencyCallerContext
{
    public required Guid RequesterUserId { get; init; }
    public required Guid WorkspaceId { get; init; }
    public IReadOnlySet<Guid> AccessibleProjectIds { get; init; } = new HashSet<Guid>();
    public bool IsWorkspaceManagerOrAdmin { get; init; }
}

public sealed record ArchivedTaskTimeEntryPolicy
{
    public required bool IsVisibleToCaller { get; init; }
    public required bool AllowsNewEntriesOnArchivedTask { get; init; }
    public required string ReasonCode { get; init; }
}

public sealed record TimerAfterProjectArchivePolicy
{
    public required bool CanStartNewTimer { get; init; }
    public required bool CanResumePausedTimer { get; init; }
    public required bool MustStopActiveTimer { get; init; }
    public required string ReasonCode { get; init; }
}

public sealed record TimeSliceSegment
{
    public required DateOnly LocalDate { get; init; }
    public required DateTimeOffset StartUtc { get; init; }
    public required DateTimeOffset EndUtc { get; init; }
    public required double Hours { get; init; }
}