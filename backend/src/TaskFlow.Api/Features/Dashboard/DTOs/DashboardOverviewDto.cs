using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Reports;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Dashboard;

public sealed record DashboardComparisonDto(
    int TasksCompletedCurrentWeek,
    int TasksCompletedPreviousWeek,
    double? TasksCompletedDeltaPercent,
    long TrackedSecondsCurrentWeek,
    long TrackedSecondsPreviousWeek,
    double? TrackedSecondsDeltaPercent);

public sealed record DashboardOverviewDto(
    DashboardCountsDto Counts, ChartDto TaskStatusDistribution, IReadOnlyList<TaskListItemDto> UpcomingTasks,
    IReadOnlyList<ActivityDto> RecentActivity,
    DashboardComparisonDto? Comparison = null);
