using Microsoft.AspNetCore.Mvc;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.Kanban;

public sealed class KanbanController(IKanbanService kanban) : ApiControllerBase
{
    /// <summary>Full board: ordered columns with ordered cards (non-archived tasks).</summary>
    [HttpGet("projects/{projectId:guid}/kanban")]
    public async Task<ActionResult<ApiResponse<KanbanBoardDto>>> Board(Guid projectId, [FromQuery] BoardQuery query, CancellationToken ct) =>
        Success(await kanban.GetBoardAsync(projectId, query, ct));

    [HttpGet("projects/{projectId:guid}/kanban/columns")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<KanbanColumnDto>>>> Columns(Guid projectId, CancellationToken ct) =>
        Success(await kanban.ListColumnsAsync(projectId, ct));

    [HttpPost("projects/{projectId:guid}/kanban/columns")]
    public async Task<ActionResult<ApiResponse<KanbanColumnDto>>> CreateColumn(Guid projectId, CreateColumnRequest request, CancellationToken ct)
    {
        var dto = await kanban.CreateColumnAsync(projectId, request, ct);
        return CreatedAt($"/api/v1/kanban/columns/{dto.Id}", dto, "Column created.");
    }

    [HttpPatch("kanban/columns/{columnId:guid}")]
    public async Task<ActionResult<ApiResponse<KanbanColumnDto>>> UpdateColumn(Guid columnId, UpdateColumnRequest request, CancellationToken ct) =>
        Success(await kanban.UpdateColumnAsync(columnId, request, ct), "Column updated.");

    /// <summary>Deletes a column; its cards move to <c>moveTasksTo</c> (or the default column).</summary>
    [HttpDelete("kanban/columns/{columnId:guid}")]
    public async Task<IActionResult> DeleteColumn(Guid columnId, [FromQuery] Guid? moveTasksTo, CancellationToken ct)
    {
        await kanban.DeleteColumnAsync(columnId, moveTasksTo, ct);
        return NoContent();
    }

    /// <summary>Atomic board save (column order and/or complete card order per column).</summary>
    [HttpPost("projects/{projectId:guid}/kanban/reorder")]
    public async Task<ActionResult<ApiResponse<KanbanBoardDto>>> Reorder(Guid projectId, ReorderBoardRequest request, CancellationToken ct) =>
        Success(await kanban.ReorderAsync(projectId, request, ct), "Board saved.");
}
