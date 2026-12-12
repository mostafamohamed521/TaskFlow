using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

public sealed record KanbanCardDto(
    Guid Id, string Title, Priority Priority, TaskItemStatus Status, DateOnly? DueDate, int Position, bool IsOverdue,
    IReadOnlyList<UserRefDto> Assignees, int ChecklistDone, int ChecklistTotal, int CommentCount, int AttachmentCount);
