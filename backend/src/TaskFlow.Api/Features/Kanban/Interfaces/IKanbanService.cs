using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

public interface IKanbanService
{
    Task<KanbanBoardDto> GetBoardAsync(Guid projectId, BoardQuery query, CancellationToken ct);
    Task<IReadOnlyList<KanbanColumnDto>> ListColumnsAsync(Guid projectId, CancellationToken ct);
    Task<KanbanColumnDto> CreateColumnAsync(Guid projectId, CreateColumnRequest request, CancellationToken ct);
    Task<KanbanColumnDto> UpdateColumnAsync(Guid columnId, UpdateColumnRequest request, CancellationToken ct);
    Task DeleteColumnAsync(Guid columnId, Guid? moveTasksTo, CancellationToken ct);
    Task<KanbanBoardDto> ReorderAsync(Guid projectId, ReorderBoardRequest request, CancellationToken ct);

    /// <summary>Placement for a new task: (column, append position, effective status).</summary>
    Task<(Guid? ColumnId, int Position, TaskItemStatus Status)> ResolveNewTaskPlacementAsync(
        Guid projectId, Guid? columnId, TaskItemStatus? status, CancellationToken ct);

    /// <summary>Moves a tracked task; re-numbers source and target columns; applies the target column's mapped status. Caller saves.</summary>
    Task<bool> MoveTrackedTaskAsync(TaskItem task, Guid targetColumnId, int targetIndex, CancellationToken ct);

    /// <summary>Sets a tracked task's status and, if the current column maps to another status, moves it to the first column mapped to the new status. Caller saves.</summary>
    Task<bool> ChangeStatusTrackedAsync(TaskItem task, TaskItemStatus status, CancellationToken ct);

    /// <summary>Closes the gap left by a task leaving its column (archive/delete). Caller saves.</summary>
    Task CompactColumnAsync(Guid? columnId, Guid excludeTaskId, CancellationToken ct);
}
