namespace TaskFlow.Api.Modules.Reports;

public interface IReportAggregationService
{
    Task<OverviewReportDto> GetOverviewAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        CancellationToken cancellationToken = default);

    Task<PagedResult<ProjectProgressItemDto>> GetProjectProgressAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        Guid? projectFilterId = null,
        CancellationToken cancellationToken = default);

    Task<PagedResult<TimeReportItemDto>> GetTimeReportAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        Guid? userFilterId = null,
        Guid? projectFilterId = null,
        CancellationToken cancellationToken = default);

    Task<PagedResult<TeamWorkloadItemDto>> GetTeamWorkloadAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        double capacityHoursPerPeriod = 40.0,
        CancellationToken cancellationToken = default);

    Task<ProductivitySummaryDto> GetProductivityAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        CancellationToken cancellationToken = default);

    ReportExportDecision EvaluateExport(
        ReportAccessContext access,
        ReportExportFormat format,
        int estimatedRowCount,
        int maxAllowedRows = 5000);
}