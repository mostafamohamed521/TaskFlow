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

public sealed record DashboardReportDto(
    ReportRangeDto Range, int TotalProjects, int ActiveProjects, int TotalTasks, int CompletedTasks, int OverdueTasks,
    int CompletionRatePercent, long TrackedSeconds, long BillableSeconds,
    ChartDto ProjectsByStatus, ChartDto TasksByStatus, ChartDto TasksByPriority, ChartDto CompletedPerDay, ChartDto HoursByProject);
