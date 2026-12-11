namespace TaskFlow.Api.Modules.Reports.Hookup;

public enum UiViewStateKind
{
    Loading = 0,
    Ready = 1,
    Empty = 2,
    Forbidden = 3
}

public sealed record UiStateEnvelope<T>
{
    public required UiViewStateKind State { get; init; }
    public required string Code { get; init; }
    public string? Message { get; init; }
    public T? Data { get; init; }
}

public sealed record PersistedTimerStateDto
{
    public required Guid SessionId { get; init; }
    public required Guid UserId { get; init; }
    public required Guid WorkspaceId { get; init; }
    public required Guid ProjectId { get; init; }
    public Guid? TaskId { get; init; }
    public required string Status { get; init; }
    public required DateTimeOffset StartedAtUtc { get; init; }
    public required int AccumulatedSeconds { get; init; }
    public required bool IsPersistedAcrossRefresh { get; init; }
}

public sealed record CalendarDragUpdateRequest
{
    public required Guid EventId { get; init; }
    public required Guid WorkspaceId { get; init; }
    public required Guid ProjectId { get; init; }
    public required DateTimeOffset NewStartsAtUtc { get; init; }
    public required DateTimeOffset NewEndsAtUtc { get; init; }
}

public sealed record CalendarDragUpdateResult
{
    public required Guid EventId { get; init; }
    public required DateTimeOffset StartsAtUtc { get; init; }
    public required DateTimeOffset EndsAtUtc { get; init; }
    public required double DurationHours { get; init; }
    public required string Status { get; init; }
}

public sealed record GanttFilterRequest
{
    public required Guid WorkspaceId { get; init; }
    public required Guid ProjectId { get; init; }
    public string? StatusFilter { get; init; }
    public Guid? AssigneeUserId { get; init; }
    public bool OnlyMilestones { get; init; }
}

public sealed record GanttFilteredItemDto
{
    public required Guid ItemId { get; init; }
    public required string Title { get; init; }
    public required string Kind { get; init; }
    public string? Status { get; init; }
    public Guid? AssigneeUserId { get; init; }
}

public sealed record ReportChartSeriesDto
{
    public required string Key { get; init; }
    public required string Label { get; init; }
    public required double Value { get; init; }
}

public sealed record ReportChartJsonDto
{
    public required string ChartType { get; init; }
    public required string CurrencyOrUnit { get; init; }
    public required IReadOnlyList<ReportChartSeriesDto> Series { get; init; }
}

public sealed record DemoWorkflowSummaryDto
{
    public required Guid TaskId { get; init; }
    public required PersistedTimerStateDto TimerState { get; init; }
    public required double TimesheetHours { get; init; }
    public required ReportChartJsonDto ReportChart { get; init; }
}