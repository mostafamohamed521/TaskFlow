using TaskFlow.Api.Common.Time;

namespace TaskFlow.Api.Modules.Reports;

public sealed record ReportQueryRange
{
    public DateTimeOffset FromUtc { get; init; }
    public DateTimeOffset ToUtc { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 25;

    public static ReportQueryRange FromLocalDates(
        DateOnly fromInclusive,
        DateOnly toInclusive,
        TimeZoneInfo workspaceTimeZone,
        int page = 1,
        int pageSize = 25)
    {
        WorkspaceDateRange bounds = WorkspaceDateRangeConverter.ToUtcBounds(
            fromInclusive,
            toInclusive,
            workspaceTimeZone);

        return new ReportQueryRange
        {
            FromUtc = bounds.StartInclusiveUtc,
            ToUtc = bounds.EndExclusiveUtc,
            Page = page,
            PageSize = pageSize
        };
    }
}

public sealed record ReportAccessContext
{
    public required Guid RequesterUserId { get; init; }
    public required Guid WorkspaceId { get; init; }
    public IReadOnlySet<Guid> AccessibleProjectIds { get; init; } = new HashSet<Guid>();
    public IReadOnlySet<Guid> WorkspaceMemberUserIds { get; init; } = new HashSet<Guid>();
    public bool IsWorkspaceManagerOrAdmin { get; init; }
}

public sealed record ReportTimeEntrySlice
{
    public required Guid EntryId { get; init; }
    public required Guid UserId { get; init; }
    public required Guid ProjectId { get; init; }
    public Guid? TaskId { get; init; }
    public required DateTimeOffset StartedAtUtc { get; init; }
    public required DateTimeOffset EndedAtUtc { get; init; }
    public bool IsBillable { get; init; }
}

public sealed record ReportTaskSlice
{
    public required Guid TaskId { get; init; }
    public required Guid ProjectId { get; init; }
    public Guid? AssigneeUserId { get; init; }
    public required string Status { get; init; }
    public DateTimeOffset? DueAtUtc { get; init; }
    public DateTimeOffset? CompletedAtUtc { get; init; }
}

public sealed record OverviewReportDto
{
    public required Guid WorkspaceId { get; init; }
    public required DateTimeOffset FromUtc { get; init; }
    public required DateTimeOffset ToUtc { get; init; }
    public required int TotalProjectsInScope { get; init; }
    public required int TotalTasks { get; init; }
    public required int CompletedTasks { get; init; }
    public required int OverdueTasks { get; init; }
    public required double TotalTrackedHours { get; init; }
    public required double BillableHours { get; init; }
    public required double CompletionRatePercent { get; init; }
}

public sealed record ProjectProgressItemDto
{
    public required Guid ProjectId { get; init; }
    public required int TotalTasks { get; init; }
    public required int CompletedTasks { get; init; }
    public required int OpenTasks { get; init; }
    public required double ProgressPercent { get; init; }
    public required double TrackedHours { get; init; }
}

public sealed record TimeReportItemDto
{
    public required Guid UserId { get; init; }
    public required Guid ProjectId { get; init; }
    public required double TotalHours { get; init; }
    public required double BillableHours { get; init; }
    public required double NonBillableHours { get; init; }
    public required int EntriesCount { get; init; }
}

public sealed record TeamWorkloadItemDto
{
    public required Guid UserId { get; init; }
    public required int AssignedTasksCount { get; init; }
    public required int CompletedTasksCount { get; init; }
    public required int OverdueTasksCount { get; init; }
    public required double TrackedHours { get; init; }
    public required double UtilizationRatio { get; init; }
}

public sealed record ProductivitySummaryDto
{
    public required Guid WorkspaceId { get; init; }
    public required DateTimeOffset FromUtc { get; init; }
    public required DateTimeOffset ToUtc { get; init; }
    public required int CompletedTasks { get; init; }
    public required double TotalTrackedHours { get; init; }
    public required double TasksPerTrackedHour { get; init; }
    public required double AverageHoursPerCompletedTask { get; init; }
    public required double BillableSharePercent { get; init; }
}

public sealed record PagedResult<T>
{
    public required IReadOnlyList<T> Items { get; init; }
    public required int Page { get; init; }
    public required int PageSize { get; init; }
    public required int TotalCount { get; init; }
}

public enum ReportExportFormat
{
    Json = 0,
    Csv = 1
}

public sealed record ReportExportDecision
{
    public required bool Allowed { get; init; }
    public required ReportExportFormat Format { get; init; }
    public required string ReasonCode { get; init; }
}

public sealed record ReportInputBatch
{
    public IReadOnlyList<ReportTimeEntrySlice> TimeEntries { get; init; } = [];
    public IReadOnlyList<ReportTaskSlice> Tasks { get; init; } = [];
}