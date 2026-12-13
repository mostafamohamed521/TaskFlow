using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Clients;
using TaskFlow.Api.Features.Deliverables;

namespace TaskFlow.Api.Features.ClientPortal;

/// <summary>
/// External client portal. Exposes only explicitly shared projects and PUBLISHED deliverable versions.
/// Tasks, comments, time entries, members and other clients are never reachable from here.
/// </summary>
public sealed class ClientPortalController(IClientPortalService portal, IDeliverableService deliverables) : ApiControllerBase
{
    [HttpGet("client-portal/projects")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<PortalProjectDto>>>> Projects(CancellationToken ct) =>
        Success(await portal.ListProjectsAsync(ct));

    [HttpGet("client-portal/projects/{projectId:guid}")]
    public async Task<ActionResult<ApiResponse<PortalProjectDetailDto>>> Project(Guid projectId, CancellationToken ct) =>
        Success(await portal.GetProjectAsync(projectId, ct));

    /// <summary>Same as GET /deliverables/{id}; for a client caller only published data is returned.</summary>
    [HttpGet("client-portal/deliverables/{deliverableId:guid}")]
    public async Task<ActionResult<ApiResponse<DeliverableDetailDto>>> Deliverable(Guid deliverableId, CancellationToken ct) =>
        Success(await deliverables.GetAsync(deliverableId, ct));

    [HttpGet("client-portal/projects/{projectId:guid}/milestones")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<Features.Projects.MilestoneDto>>>> Milestones(Guid projectId, CancellationToken ct) =>
        Success(await portal.ListProjectMilestonesAsync(projectId, ct));

    [HttpGet("client-portal/activity")]
    public async Task<ActionResult<ApiResponse<PagedResult<Features.Workspaces.ActivityDto>>>> Activity([FromQuery] Guid? projectId, [FromQuery] PageQuery query, CancellationToken ct) =>
        Success(await portal.ListActivityAsync(projectId, query, ct));
}
