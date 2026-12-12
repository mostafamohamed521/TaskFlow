using Microsoft.AspNetCore.Mvc;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed class ProjectsController(IProjectService projects) : ApiControllerBase
{
    /// <summary>All Projects across the caller's workspaces (filter with workspaceId, archived, status, search, sort).</summary>
    [HttpGet("projects")]
    public async Task<ActionResult<ApiResponse<PagedResult<ProjectSummaryDto>>>> ListAll([FromQuery] ProjectListQuery query, CancellationToken ct) =>
        Success(await projects.ListAsync(query, ct));

    [HttpGet("workspaces/{workspaceId:guid}/projects")]
    public async Task<ActionResult<ApiResponse<PagedResult<ProjectSummaryDto>>>> List(Guid workspaceId, [FromQuery] ProjectListQuery query, CancellationToken ct)
    {
        query.WorkspaceId = workspaceId;
        return Success(await projects.ListAsync(query, ct));
    }

    /// <summary>Creates the project, the creator's Manager membership and the default Kanban columns atomically.</summary>
    [HttpPost("workspaces/{workspaceId:guid}/projects")]
    public async Task<ActionResult<ApiResponse<ProjectDetailDto>>> Create(Guid workspaceId, CreateProjectRequest request, CancellationToken ct)
    {
        var dto = await projects.CreateAsync(workspaceId, request, ct);
        return CreatedAt($"/api/v1/projects/{dto.Id}", dto, "Project created.");
    }

    [HttpGet("projects/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ProjectDetailDto>>> Get(Guid id, CancellationToken ct) =>
        Success(await projects.GetAsync(id, ct));

    [HttpPatch("projects/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ProjectDetailDto>>> Update(Guid id, UpdateProjectRequest request, CancellationToken ct) =>
        Success(await projects.UpdateAsync(id, request, ct), "Project updated.");

    [HttpPost("projects/{id:guid}/archive")]
    public async Task<ActionResult<ApiResponse<ProjectDetailDto>>> Archive(Guid id, CancellationToken ct) =>
        Success(await projects.ArchiveAsync(id, ct), "Project archived.");

    [HttpPost("projects/{id:guid}/restore")]
    public async Task<ActionResult<ApiResponse<ProjectDetailDto>>> Restore(Guid id, CancellationToken ct) =>
        Success(await projects.RestoreAsync(id, ct), "Project restored.");

    [HttpGet("projects/{id:guid}/overview")]
    public async Task<ActionResult<ApiResponse<ProjectOverviewDto>>> Overview(Guid id, CancellationToken ct) =>
        Success(await projects.GetOverviewAsync(id, ct));

    [HttpGet("projects/{id:guid}/activity")]
    public async Task<ActionResult<ApiResponse<PagedResult<ActivityDto>>>> Activity(Guid id, [FromQuery] PageQuery query, CancellationToken ct) =>
        Success(await projects.GetActivityAsync(id, query, ct));

    [HttpGet("projects/{id:guid}/members")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ProjectMemberDto>>>> Members(Guid id, CancellationToken ct) =>
        Success(await projects.ListMembersAsync(id, ct));

    [HttpPost("projects/{id:guid}/members")]
    public async Task<ActionResult<ApiResponse<ProjectMemberDto>>> AddMember(Guid id, AddProjectMemberRequest request, CancellationToken ct)
    {
        var dto = await projects.AddMemberAsync(id, request, ct);
        return CreatedAt($"/api/v1/projects/{id}/members/{dto.UserId}", dto, "Member added.");
    }

    [HttpPatch("projects/{id:guid}/members/{userId:guid}")]
    public async Task<ActionResult<ApiResponse<ProjectMemberDto>>> UpdateMember(Guid id, Guid userId, UpdateProjectMemberRequest request, CancellationToken ct) =>
        Success(await projects.UpdateMemberAsync(id, userId, request, ct), "Member updated.");

    [HttpDelete("projects/{id:guid}/members/{userId:guid}")]
    public async Task<IActionResult> RemoveMember(Guid id, Guid userId, CancellationToken ct)
    {
        await projects.RemoveMemberAsync(id, userId, ct);
        return NoContent();
    }
}
