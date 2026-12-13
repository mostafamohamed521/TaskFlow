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

public sealed record DashboardCountsDto(
    int Workspaces, int ActiveProjects, int MyOpenTasks, int MyOverdueTasks, int MyDueToday, int MyDueThisWeek,
    int UnreadNotifications, long MyTrackedSecondsLast7Days, bool HasActiveTimer);
