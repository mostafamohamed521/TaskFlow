using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

public sealed record KanbanBoardDto(Guid ProjectId, string ProjectName, bool IsReadOnly, IReadOnlyList<KanbanBoardColumnDto> Columns);
