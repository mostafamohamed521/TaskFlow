using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Tasks;

public sealed class TaskTemplate : IHasTimestamps
{
    public Guid Id { get; set; }
    public Guid WorkspaceId { get; set; }
    public Workspace? Workspace { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Priority DefaultPriority { get; set; } = Priority.Medium;
    public int? EstimateMinutes { get; set; }
    public string? ChecklistJson { get; set; }
    public Guid CreatedById { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
