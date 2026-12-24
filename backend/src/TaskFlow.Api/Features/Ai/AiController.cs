using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Ai;

/// <summary>Authenticated, permission-checked AI suggestions. No browser-to-n8n requests.</summary>
[EnableRateLimiting(RateLimitPolicy)]
public sealed class AiController(AiProjectService ai) : ApiControllerBase
{
    public const string RateLimitPolicy = "ai-assistant";

    [HttpPost("ai/projects/{projectId:guid}/generate-tasks")]
    public async Task<ActionResult<ApiResponse<AiTaskGenerationResult>>> GenerateTasks(
        Guid projectId, GenerateTasksRequest request, CancellationToken ct) =>
        Success(await ai.GenerateAsync(projectId, request, ct));

    [HttpPost("ai/projects/{projectId:guid}/summary")]
    public async Task<ActionResult<ApiResponse<AiProjectInsight>>> Summary(Guid projectId, CancellationToken ct) =>
        Success(await ai.SummaryAsync(projectId, ct));

    /// <summary>Requires user review; AI never persists proposed tasks automatically.</summary>
    [HttpPost("ai/projects/{projectId:guid}/apply-tasks")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<TaskDetailDto>>>> Apply(
        Guid projectId, ApplyAiTasksRequest request, CancellationToken ct) =>
        Success(await ai.ApplyAsync(projectId, request, ct), "Selected AI suggestions were created.");
}
