namespace TaskFlow.Api.Modules.Reports;

public interface IReportPrivacyAndPerformanceService
{
    Task<AuthorizedReportQueryScope> AuthorizeAndNormalizeAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportQueryPolicy? policy = null,
        Guid? targetUserId = null,
        Guid? targetProjectId = null,
        bool requiresTeamPrivilege = false,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ProjectedTimeEntryRow>> ProjectScopedTimeEntriesAsync(
        AuthorizedReportQueryScope scope,
        IQueryable<ReportTimeEntrySlice> sourceEntries,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ProjectedTaskRow>> ProjectScopedTasksAsync(
        AuthorizedReportQueryScope scope,
        IQueryable<ReportTaskSlice> sourceTasks,
        CancellationToken cancellationToken = default);
}