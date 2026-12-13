using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

/// <summary>Links an Identity account to a client. Grants portal access only — never workspace membership.</summary>
public sealed class ClientUser
{
    public Guid ClientId { get; set; }
    public Client? Client { get; set; }
    public Guid UserId { get; set; }
    public ApplicationUser? User { get; set; }
    public DateTime AddedAt { get; set; }
}
