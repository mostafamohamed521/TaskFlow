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

public interface IReportService
{
    Task<DashboardReportDto> DashboardAsync(ReportQuery query, CancellationToken ct);
    Task<ProjectReportDto> ProjectsAsync(ProjectReportQuery query, CancellationToken ct);
    Task<ProductivityReportDto> ProductivityAsync(ReportQuery query, CancellationToken ct);
    Task<TimeReportDto> TimeAsync(TimeReportQuery query, CancellationToken ct);
    Task<string> TimeCsvAsync(TimeReportQuery query, CancellationToken ct);
}
