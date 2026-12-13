using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;

namespace TaskFlow.Api.Features.Workspaces;

public sealed class WorkspaceMember
{
    public Guid Id { get; set; }
    public Guid WorkspaceId { get; set; }
    public Workspace? Workspace { get; set; }
    public Guid UserId { get; set; }
    public ApplicationUser? User { get; set; }
    public WorkspaceRole Role { get; set; }
    public DateTime JoinedAt { get; set; }
}
