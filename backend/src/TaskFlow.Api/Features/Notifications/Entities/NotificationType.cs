using TaskFlow.Api.Infrastructure.Identity;

namespace TaskFlow.Api.Features.Notifications;

public enum NotificationType
{
    WorkspaceInvitation,
    WorkspaceMembership,
    ProjectMembership,
    TaskAssigned,
    TaskComment,
    ClientInvitation,
    DeliverablePublished,
    DeliverableReviewed,
    ChangeRequestOpened,
    ChangeRequestUpdated,
    OwnershipTransferred
}
