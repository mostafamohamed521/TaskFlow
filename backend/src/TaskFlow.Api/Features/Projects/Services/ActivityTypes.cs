using System.Text.Json;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.Projects;

public static class ActivityTypes
{
    public const string WorkspaceCreated = "workspace.created";
    public const string WorkspaceUpdated = "workspace.updated";
    public const string WorkspaceArchived = "workspace.archived";
    public const string WorkspaceRestored = "workspace.restored";
    public const string MemberJoined = "workspace.member_joined";
    public const string MemberRoleChanged = "workspace.member_role_changed";
    public const string MemberRemoved = "workspace.member_removed";
    public const string OwnershipTransferred = "workspace.ownership_transferred";
    public const string ProjectCreated = "project.created";
    public const string ProjectUpdated = "project.updated";
    public const string ProjectArchived = "project.archived";
    public const string ProjectRestored = "project.restored";
    public const string ProjectMemberAdded = "project.member_added";
    public const string ProjectMemberChanged = "project.member_changed";
    public const string ProjectMemberRemoved = "project.member_removed";
    public const string TaskCreated = "task.created";
    public const string TaskUpdated = "task.updated";
    public const string TaskStatusChanged = "task.status_changed";
    public const string TaskMoved = "task.moved";
    public const string TaskArchived = "task.archived";
    public const string TaskRestored = "task.restored";
    public const string TaskDeleted = "task.deleted";
    public const string TaskAssigned = "task.assigned";
    public const string TaskUnassigned = "task.unassigned";
    public const string ChecklistChanged = "task.checklist_changed";
    public const string CommentAdded = "task.comment_added";
    public const string AttachmentAdded = "task.attachment_added";
    public const string AttachmentRemoved = "task.attachment_removed";
    public const string DependencyAdded = "task.dependency_added";
    public const string DependencyRemoved = "task.dependency_removed";
    public const string DeliverableCreated = "deliverable.created";
    public const string DeliverableVersionUploaded = "deliverable.version_uploaded";
    public const string DeliverablePublished = "deliverable.published";
    public const string DeliverableReviewed = "deliverable.reviewed";
    public const string ClientAccessGranted = "client.access_granted";
    public const string ClientAccessRevoked = "client.access_revoked";
}
