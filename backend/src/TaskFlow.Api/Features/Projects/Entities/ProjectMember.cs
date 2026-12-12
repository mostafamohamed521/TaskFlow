using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed class ProjectMember
{
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public Guid UserId { get; set; }
    public ApplicationUser? User { get; set; }
    public ProjectAccessLevel AccessLevel { get; set; } = ProjectAccessLevel.Editor;
    public DateTime AddedAt { get; set; }
    public Guid AddedById { get; set; }
}
