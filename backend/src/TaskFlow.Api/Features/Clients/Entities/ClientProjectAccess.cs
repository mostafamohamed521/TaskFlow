using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

/// <summary>
/// Explicit project grant. Carries <see cref="WorkspaceId"/> and composite foreign keys
/// (ClientId, WorkspaceId) → Client and (ProjectId, WorkspaceId) → Project so the database itself
/// rejects a grant between a client and a project of different workspaces.
/// </summary>
public sealed class ClientProjectAccess
{
    public Guid Id { get; set; }
    public Guid WorkspaceId { get; set; }
    public Guid ClientId { get; set; }
    public Client? Client { get; set; }
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public ClientAccessStatus Status { get; set; } = ClientAccessStatus.Active;
    public Guid GrantedById { get; set; }
    public DateTime GrantedAt { get; set; }
    public Guid? RevokedById { get; set; }
    public DateTime? RevokedAt { get; set; }
}
