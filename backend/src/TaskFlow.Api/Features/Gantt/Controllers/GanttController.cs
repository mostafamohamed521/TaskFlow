using System.ComponentModel.DataAnnotations;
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

namespace TaskFlow.Api.Features.Gantt;

public sealed class GanttController(IGanttService gantt) : ApiControllerBase
{
    /// <summary>Timeline of scheduled tasks with progress, finish-to-start links and detected date conflicts.</summary>
    [HttpGet("projects/{projectId:guid}/gantt")]
    public async Task<ActionResult<ApiResponse<GanttDto>>> Get(Guid projectId, CancellationToken ct) => Success(await gantt.GetAsync(projectId, ct));

    [HttpGet("tasks/{taskId:guid}/dependencies")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<DependencyRefDto>>>> List(Guid taskId, CancellationToken ct) =>
        Success(await gantt.ListDependenciesAsync(taskId, ct));

    /// <summary>Adds "task depends on dependsOnTaskId". 422 for self/cross-project/cycles, 409 for duplicates.</summary>
    [HttpPost("tasks/{taskId:guid}/dependencies")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<DependencyRefDto>>>> Add(Guid taskId, AddDependencyRequest request, CancellationToken ct) =>
        Success(await gantt.AddDependencyAsync(taskId, request.DependsOnTaskId!.Value, ct), "Dependency added.");

    [HttpDelete("tasks/{taskId:guid}/dependencies/{dependsOnTaskId:guid}")]
    public async Task<IActionResult> Remove(Guid taskId, Guid dependsOnTaskId, CancellationToken ct)
    {
        await gantt.RemoveDependencyAsync(taskId, dependsOnTaskId, ct);
        return NoContent();
    }
}
