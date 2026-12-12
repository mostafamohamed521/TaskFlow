using Microsoft.AspNetCore.Mvc;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.Tasks;

public sealed class TaskTemplatesController(ITaskTemplateService templates) : ApiControllerBase
{
    [HttpGet("workspaces/{workspaceId:guid}/task-templates")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<TaskTemplateDto>>>> List(Guid workspaceId, CancellationToken ct) =>
        Success(await templates.ListAsync(workspaceId, ct));

    [HttpPost("workspaces/{workspaceId:guid}/task-templates")]
    public async Task<ActionResult<ApiResponse<TaskTemplateDto>>> Create(Guid workspaceId, CreateTaskTemplateRequest request, CancellationToken ct)
    {
        var dto = await templates.CreateAsync(workspaceId, request, ct);
        return CreatedAt($"/api/v1/workspaces/{workspaceId}/task-templates", dto, "Task template created.");
    }

    [HttpPatch("task-templates/{templateId:guid}")]
    public async Task<ActionResult<ApiResponse<TaskTemplateDto>>> Update(Guid templateId, UpdateTaskTemplateRequest request, CancellationToken ct) =>
        Success(await templates.UpdateAsync(templateId, request, ct), "Task template updated.");

    [HttpDelete("task-templates/{templateId:guid}")]
    public async Task<IActionResult> Delete(Guid templateId, CancellationToken ct)
    {
        await templates.DeleteAsync(templateId, ct);
        return NoContent();
    }

    [HttpPost("projects/{projectId:guid}/tasks/from-template/{templateId:guid}")]
    public async Task<ActionResult<ApiResponse<TaskDetailDto>>> CreateTaskFromTemplate(Guid projectId, Guid templateId, CreateFromTemplateRequest? request, CancellationToken ct)
    {
        var dto = await templates.CreateTaskFromTemplateAsync(projectId, templateId, request, ct);
        return CreatedAt($"/api/v1/tasks/{dto.Id}", dto, "Task created from template.");
    }
}
