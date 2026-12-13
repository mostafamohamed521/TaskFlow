using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

/// <summary>Internal comment. Never exposed to client-portal users.</summary>
public sealed class TaskComment
{
    public Guid Id { get; set; }
    public Guid TaskId { get; set; }
    public TaskItem? Task { get; set; }
    public Guid? ParentCommentId { get; set; }
    public TaskComment? ParentComment { get; set; }
    public Guid AuthorId { get; set; }
    public ApplicationUser? Author { get; set; }
    public string Body { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? EditedAt { get; set; }
    public DateTime? DeletedAt { get; set; }
}
