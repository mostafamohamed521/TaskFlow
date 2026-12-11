using TaskFlow.Api.Modules.TimeTracking.Domain;

namespace TaskFlow.Api.Modules.Reports.Hookup;

public interface IFrontendHookupService
{
    Task<UiStateEnvelope<PersistedTimerStateDto>> GetPersistedTimerAsync(
        ReportAccessContext access,
        TimerSessionSnapshot? activeSession,
        DateTimeOffset asOfUtc,
        CancellationToken cancellationToken = default);

    Task<UiStateEnvelope<CalendarDragUpdateResult>> RescheduleCalendarEventAsync(
        ReportAccessContext access,
        CalendarDragUpdateRequest request,
        CancellationToken cancellationToken = default);

    Task<UiStateEnvelope<IReadOnlyList<GanttFilteredItemDto>>> FilterGanttItemsAsync(
        ReportAccessContext access,
        GanttFilterRequest request,
        IEnumerable<GanttFilteredItemDto> items,
        CancellationToken cancellationToken = default);

    Task<UiStateEnvelope<ReportChartJsonDto>> BuildReportChartAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        CancellationToken cancellationToken = default);

    Task<UiStateEnvelope<DemoWorkflowSummaryDto>> RunDemoFlowAsync(
        ReportAccessContext access,
        Guid taskId,
        Guid projectId,
        DateTimeOffset startedAtUtc,
        DateTimeOffset stoppedAtUtc,
        CancellationToken cancellationToken = default);
}