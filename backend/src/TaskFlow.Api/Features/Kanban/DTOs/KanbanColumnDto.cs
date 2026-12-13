using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

public sealed record KanbanColumnDto(
    Guid Id, Guid ProjectId, string Name, int Position, bool IsDefault, TaskItemStatus? MappedStatus,
    int? WipLimit, int TaskCount, bool EnforceWipLimit = false, string? Color = null);
