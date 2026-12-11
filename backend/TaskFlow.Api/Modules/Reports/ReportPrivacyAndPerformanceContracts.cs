namespace TaskFlow.Api.Modules.Reports;

public sealed record ReportQueryPolicy
{
    public int MaxRangeDays { get; init; } = 366;
    public int MaxPageSize { get; init; } = 200;
    public bool RequireAsNoTrackingForReads { get; init; } = true;
}

public sealed record AuthorizedReportQueryScope
{
    public required Guid RequesterUserId { get; init; }
    public required Guid WorkspaceId { get; init; }
    public required IReadOnlySet<Guid> AllowedProjectIds { get; init; }
    public required IReadOnlySet<Guid> AllowedWorkspaceMemberIds { get; init; }
    public required bool CanViewTeamMetrics { get; init; }
    public required DateTimeOffset FromUtc { get; init; }
    public required DateTimeOffset ToUtc { get; init; }
    public required int Page { get; init; }
    public required int PageSize { get; init; }
    public required bool UseAsNoTracking { get; init; }
}

public sealed record ProjectedTimeEntryRow
{
    public required Guid EntryId { get; init; }
    public required Guid UserId { get; init; }
    public required Guid ProjectId { get; init; }
    public required DateTimeOffset StartedAtUtc { get; init; }
    public required DateTimeOffset EndedAtUtc { get; init; }
    public required bool IsBillable { get; init; }
}

public sealed record ProjectedTaskRow
{
    public required Guid TaskId { get; init; }
    public required Guid ProjectId { get; init; }
    public Guid? AssigneeUserId { get; init; }
    public required string Status { get; init; }
    public DateTimeOffset? DueAtUtc { get; init; }
}