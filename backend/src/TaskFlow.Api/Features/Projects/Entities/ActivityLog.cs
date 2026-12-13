using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

/// <summary>
/// Unified, append-only audit/activity feed. A row with a <see cref="TaskId"/> is the "TaskActivity"
/// of the specification; rows without it are workspace/project-level events.
/// </summary>
public sealed class ActivityLog
{
    public Guid Id { get; set; }
    public Guid WorkspaceId { get; set; }
    public Guid? ProjectId { get; set; }
    public Guid? TaskId { get; set; }
    public Guid ActorId { get; set; }
    public ApplicationUser? Actor { get; set; }
    public string ActionType { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string? DetailsJson { get; set; }
    public DateTime CreatedAt { get; set; }
}
