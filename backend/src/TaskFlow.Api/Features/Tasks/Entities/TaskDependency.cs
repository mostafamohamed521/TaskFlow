using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

/// <summary>Finish-to-start dependency: <see cref="TaskId"/> depends on <see cref="DependsOnTaskId"/>. Acyclic, same project.</summary>
public sealed class TaskDependency
{
    public Guid TaskId { get; set; }
    public TaskItem? Task { get; set; }
    public Guid DependsOnTaskId { get; set; }
    public TaskItem? DependsOnTask { get; set; }
    public DateTime CreatedAt { get; set; }
    public Guid CreatedById { get; set; }
}
