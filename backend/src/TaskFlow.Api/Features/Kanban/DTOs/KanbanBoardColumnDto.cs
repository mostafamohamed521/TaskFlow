using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

public sealed record KanbanBoardColumnDto(KanbanColumnDto Column, IReadOnlyList<KanbanCardDto> Cards);
