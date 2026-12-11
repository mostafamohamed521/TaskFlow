using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

/// <summary>Workflow status. Independent from Kanban columns — see KanbanColumn.MappedStatus.</summary>
public enum TaskItemStatus { Todo, InProgress, InReview, Done, Cancelled }
