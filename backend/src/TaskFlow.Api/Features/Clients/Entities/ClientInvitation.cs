using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

public sealed class ClientInvitation
{
    public Guid Id { get; set; }
    public Guid ClientId { get; set; }
    public Client? Client { get; set; }
    public string Email { get; set; } = string.Empty;
    public string EmailNormalized { get; set; } = string.Empty;
    public string TokenHash { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public InvitationStatus Status { get; set; } = InvitationStatus.Pending;
    public Guid InvitedById { get; set; }
    public Guid? AcceptedById { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? RespondedAt { get; set; }
}
