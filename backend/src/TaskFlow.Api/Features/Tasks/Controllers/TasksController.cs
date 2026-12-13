using Microsoft.AspNetCore.Mvc;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class TasksController(ITaskService tasks) : ApiControllerBase
{
    [HttpGet("projects/{projectId:guid}/tasks")]
    public async Task<ActionResult<ApiResponse<PagedResult<TaskListItemDto>>>> List(Guid projectId, [FromQuery] TaskListQuery query, CancellationToken ct) =>
        Success(await tasks.ListProjectTasksAsync(projectId, query, ct));

    /// <summary>My Tasks: tasks assigned to the caller in projects they can see (server-side filtered).</summary>
    [HttpGet("tasks/mine")]
    public async Task<ActionResult<ApiResponse<PagedResult<TaskListItemDto>>>> Mine([FromQuery] MyTaskListQuery query, CancellationToken ct) =>
        Success(await tasks.ListMyTasksAsync(query, ct));

    [HttpPost("projects/{projectId:guid}/tasks")]
    public async Task<ActionResult<ApiResponse<TaskDetailDto>>> Create(Guid projectId, CreateTaskRequest request, CancellationToken ct)
    {
        var dto = await tasks.CreateAsync(projectId, request, ct);
        return CreatedAt($"/api/v1/tasks/{dto.Id}", dto, "Task created.");
    }

    [HttpGet("tasks/{id:guid}")]
    public async Task<ActionResult<ApiResponse<TaskDetailDto>>> Get(Guid id, CancellationToken ct) => Success(await tasks.GetAsync(id, ct));

    [HttpPatch("tasks/{id:guid}")]
    public async Task<ActionResult<ApiResponse<TaskDetailDto>>> Update(Guid id, UpdateTaskRequest request, CancellationToken ct) =>
        Success(await tasks.UpdateAsync(id, request, ct), "Task updated.");

    /// <summary>Soft delete (task creator or project manager).</summary>
    [HttpDelete("tasks/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await tasks.DeleteAsync(id, ct);
        return NoContent();
    }

    /// <summary>Changes status; the card moves to the first column mapped to that status (see Kanban model).</summary>
    [HttpPatch("tasks/{id:guid}/status")]
    public async Task<ActionResult<ApiResponse<TaskDetailDto>>> ChangeStatus(Guid id, UpdateTaskStatusRequest request, CancellationToken ct) =>
        Success(await tasks.ChangeStatusAsync(id, request, ct), "Status updated.");

    /// <summary>Drag-and-drop: move to a column at a 0-based index. Both columns are renumbered in one transaction.</summary>
    [HttpPatch("tasks/{id:guid}/position")]
    public async Task<ActionResult<ApiResponse<TaskDetailDto>>> Move(Guid id, MoveTaskRequest request, CancellationToken ct) =>
        Success(await tasks.MoveAsync(id, request, ct), "Task moved.");

    [HttpPost("tasks/{id:guid}/move-project")]
    public async Task<ActionResult<ApiResponse<TaskDetailDto>>> MoveToProject(Guid id, MoveTaskProjectRequest request, CancellationToken ct) =>
        Success(await tasks.MoveToProjectAsync(id, request, ct), "Task moved to project.");

    [HttpPut("tasks/{id:guid}/labels")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<LabelDto>>>> SetLabels(Guid id, SetTaskLabelsRequest request, CancellationToken ct) =>
        Success(await tasks.SetLabelsAsync(id, request, ct), "Labels updated.");

    [HttpPost("tasks/{id:guid}/archive")]
    public async Task<ActionResult<ApiResponse<TaskDetailDto>>> Archive(Guid id, CancellationToken ct) =>
        Success(await tasks.ArchiveAsync(id, ct), "Task archived.");

    [HttpPost("tasks/{id:guid}/restore")]
    public async Task<ActionResult<ApiResponse<TaskDetailDto>>> Restore(Guid id, CancellationToken ct) =>
        Success(await tasks.RestoreAsync(id, ct), "Task restored.");
}
