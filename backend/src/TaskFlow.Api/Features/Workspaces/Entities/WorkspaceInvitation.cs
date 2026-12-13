using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;

namespace TaskFlow.Api.Features.Workspaces;

public sealed class WorkspaceInvitation
{
    public Guid Id { get; set; }
    public Guid WorkspaceId { get; set; }
    public Workspace? Workspace { get; set; }
    public string Email { get; set; } = string.Empty;
    public string EmailNormalized { get; set; } = string.Empty;

    /// <summary>Admin, Member or Viewer. Owner is never granted through invitations.</summary>
    public WorkspaceRole Role { get; set; }

    /// <summary>SHA-256 (hex) of the token. The raw token only exists in the e-mail link.</summary>
    public string TokenHash { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public InvitationStatus Status { get; set; } = InvitationStatus.Pending;
    public Guid InvitedById { get; set; }
    public Guid? AcceptedById { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? RespondedAt { get; set; }
    public DateTime? LastSentAt { get; set; }
    public int SendCount { get; set; }
}
