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

public sealed class DashboardController(IDashboardService dashboard) : ApiControllerBase
{
    /// <summary>Home dashboard cards, status chart, upcoming tasks and recent activity (optionally for one workspace).</summary>
    [HttpGet("dashboard/overview")]
    public async Task<ActionResult<ApiResponse<DashboardOverviewDto>>> Overview([FromQuery] Guid? workspaceId, CancellationToken ct) =>
        Success(await dashboard.GetOverviewAsync(workspaceId, ct));
}
