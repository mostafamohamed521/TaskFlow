using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public interface ITaskService
{
    Task<PagedResult<TaskListItemDto>> ListProjectTasksAsync(Guid projectId, TaskListQuery query, CancellationToken ct);
    Task<PagedResult<TaskListItemDto>> ListMyTasksAsync(MyTaskListQuery query, CancellationToken ct);
    Task<TaskDetailDto> CreateAsync(Guid projectId, CreateTaskRequest request, CancellationToken ct);
    Task<TaskDetailDto> GetAsync(Guid id, CancellationToken ct);
    Task<TaskDetailDto> UpdateAsync(Guid id, UpdateTaskRequest request, CancellationToken ct);
    Task<TaskDetailDto> ChangeStatusAsync(Guid id, UpdateTaskStatusRequest request, CancellationToken ct);
    Task<TaskDetailDto> MoveAsync(Guid id, MoveTaskRequest request, CancellationToken ct);
    Task<TaskDetailDto> MoveToProjectAsync(Guid id, MoveTaskProjectRequest request, CancellationToken ct);
    Task<IReadOnlyList<LabelDto>> SetLabelsAsync(Guid id, SetTaskLabelsRequest request, CancellationToken ct);
    Task<TaskDetailDto> ArchiveAsync(Guid id, CancellationToken ct);
    Task<TaskDetailDto> RestoreAsync(Guid id, CancellationToken ct);
    Task DeleteAsync(Guid id, CancellationToken ct);
}
