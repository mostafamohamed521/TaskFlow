using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;

namespace TaskFlow.Api.Features.Reports;

public sealed class ReportsController(IReportService reports) : ApiControllerBase
{
    [HttpGet("reports/dashboard")]
    public async Task<ActionResult<ApiResponse<DashboardReportDto>>> Dashboard([FromQuery] ReportQuery query, CancellationToken ct) =>
        Success(await reports.DashboardAsync(query, ct));

    [HttpGet("reports/projects")]
    public async Task<ActionResult<ApiResponse<ProjectReportDto>>> Projects([FromQuery] ProjectReportQuery query, CancellationToken ct) =>
        Success(await reports.ProjectsAsync(query, ct));

    [HttpGet("reports/productivity")]
    public async Task<ActionResult<ApiResponse<ProductivityReportDto>>> Productivity([FromQuery] ReportQuery query, CancellationToken ct) =>
        Success(await reports.ProductivityAsync(query, ct));

    [HttpGet("reports/time")]
    public async Task<ActionResult<ApiResponse<TimeReportDto>>> Time([FromQuery] TimeReportQuery query, CancellationToken ct) =>
        Success(await reports.TimeAsync(query, ct));

    /// <summary>CSV export of the time entries behind <c>/reports/time</c> (same filters and permissions).</summary>
    [HttpGet("reports/time/export")]
    [Produces("text/csv", "application/json")]
    public async Task<IActionResult> TimeCsv([FromQuery] TimeReportQuery query, CancellationToken ct)
    {
        var csv = await reports.TimeCsvAsync(query, ct);
        Response.Headers.CacheControl = "private, no-store";
        return File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv)).ToArray(), "text/csv; charset=utf-8", "taskflow-time-report.csv");
    }
}
