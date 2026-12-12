using Microsoft.AspNetCore.Mvc;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.Projects;

public sealed class ProjectExtrasController(IProjectExtrasService extras) : ApiControllerBase
{
    [HttpGet("projects/{projectId:guid}/milestones")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<MilestoneDto>>>> ListMilestones(Guid projectId, CancellationToken ct) =>
        Success(await extras.ListMilestonesAsync(projectId, ct));

    [HttpPost("projects/{projectId:guid}/milestones")]
    public async Task<ActionResult<ApiResponse<MilestoneDto>>> CreateMilestone(Guid projectId, CreateMilestoneRequest request, CancellationToken ct)
    {
        var dto = await extras.CreateMilestoneAsync(projectId, request, ct);
        return CreatedAt($"/api/v1/projects/{projectId}/milestones", dto, "Milestone created.");
    }

    [HttpPatch("milestones/{milestoneId:guid}")]
    public async Task<ActionResult<ApiResponse<MilestoneDto>>> UpdateMilestone(Guid milestoneId, UpdateMilestoneRequest request, CancellationToken ct) =>
        Success(await extras.UpdateMilestoneAsync(milestoneId, request, ct), "Milestone updated.");

    [HttpDelete("milestones/{milestoneId:guid}")]
    public async Task<IActionResult> DeleteMilestone(Guid milestoneId, CancellationToken ct)
    {
        await extras.DeleteMilestoneAsync(milestoneId, ct);
        return NoContent();
    }

    [HttpGet("projects/{projectId:guid}/labels")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<LabelDto>>>> ListLabels(Guid projectId, CancellationToken ct) =>
        Success(await extras.ListLabelsAsync(projectId, ct));

    [HttpPost("projects/{projectId:guid}/labels")]
    public async Task<ActionResult<ApiResponse<LabelDto>>> CreateLabel(Guid projectId, CreateLabelRequest request, CancellationToken ct)
    {
        var dto = await extras.CreateLabelAsync(projectId, request, ct);
        return CreatedAt($"/api/v1/projects/{projectId}/labels", dto, "Label created.");
    }

    [HttpDelete("labels/{labelId:guid}")]
    public async Task<IActionResult> DeleteLabel(Guid labelId, CancellationToken ct)
    {
        await extras.DeleteLabelAsync(labelId, ct);
        return NoContent();
    }
}
