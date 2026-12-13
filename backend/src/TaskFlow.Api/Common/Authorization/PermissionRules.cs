using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Common.Authorization;

/// <summary>Effective permission of a user on a project, from weakest to strongest.</summary>
public enum ProjectPermission { None = 0, View = 1, Edit = 2, Manage = 3 }

/// <summary>Workspace-level capabilities. Evaluated by <see cref="PermissionRules.Can(WorkspaceRole, WorkspaceAction)"/>.</summary>
public enum WorkspaceAction
{
    View,
    EditSettings,
    Archive,
    TransferOwnership,
    ManageMembers,
    InviteMembers,
    ViewInvitations,
    CreateProject,
    ViewAllProjects,
    ManageClients,
    ViewClients,
    ViewTeamReports,
    ManageCalendar
}

/// <summary>
/// Pure, side-effect free authorization rules (the "role matrix"). Persistence lookups happen in
/// <c>AccessService</c>; this class only decides. Covered by unit tests.
/// </summary>
public static class PermissionRules
{
    public static bool Can(WorkspaceRole role, WorkspaceAction action) => action switch
    {
        WorkspaceAction.View => true,
        WorkspaceAction.EditSettings => role is WorkspaceRole.Owner or WorkspaceRole.Admin,
        WorkspaceAction.Archive => role == WorkspaceRole.Owner,
        WorkspaceAction.TransferOwnership => role == WorkspaceRole.Owner,
        WorkspaceAction.ManageMembers => role is WorkspaceRole.Owner or WorkspaceRole.Admin,
        WorkspaceAction.InviteMembers => role is WorkspaceRole.Owner or WorkspaceRole.Admin,
        WorkspaceAction.ViewInvitations => role is WorkspaceRole.Owner or WorkspaceRole.Admin,
        WorkspaceAction.CreateProject => role is WorkspaceRole.Owner or WorkspaceRole.Admin or WorkspaceRole.Member,
        WorkspaceAction.ViewAllProjects => role is WorkspaceRole.Owner or WorkspaceRole.Admin,
        WorkspaceAction.ManageClients => role is WorkspaceRole.Owner or WorkspaceRole.Admin,
        WorkspaceAction.ViewClients => role is WorkspaceRole.Owner or WorkspaceRole.Admin or WorkspaceRole.Member,
        WorkspaceAction.ViewTeamReports => role is WorkspaceRole.Owner or WorkspaceRole.Admin,
        WorkspaceAction.ManageCalendar => role is WorkspaceRole.Owner or WorkspaceRole.Admin or WorkspaceRole.Member,
        _ => false
    };

    /// <summary>
    /// Effective project permission.
    /// <list type="bullet">
    /// <item>No workspace membership → None (callers answer 404).</item>
    /// <item>Workspace Owner/Admin → Manage on every project (including Private).</item>
    /// <item>Explicit project member → its access level (Manager→Manage, Editor→Edit, Viewer→View), capped at View for workspace Viewers.</item>
    /// <item>Not a project member: Workspace-visible project → View; Private project → None.</item>
    /// </list>
    /// </summary>
    public static ProjectPermission EffectiveProjectPermission(
        WorkspaceRole? workspaceRole,
        ProjectVisibility visibility,
        ProjectAccessLevel? projectAccess)
    {
        if (workspaceRole is null) return ProjectPermission.None;
        if (workspaceRole is WorkspaceRole.Owner or WorkspaceRole.Admin) return ProjectPermission.Manage;

        if (projectAccess is not null)
        {
            var fromAccess = projectAccess switch
            {
                ProjectAccessLevel.Manager => ProjectPermission.Manage,
                ProjectAccessLevel.Editor => ProjectPermission.Edit,
                _ => ProjectPermission.View
            };
            return workspaceRole == WorkspaceRole.Viewer ? ProjectPermission.View : fromAccess;
        }

        return visibility == ProjectVisibility.Workspace ? ProjectPermission.View : ProjectPermission.None;
    }

    /// <summary>Roles that may be granted through member management (Owner only via transfer).</summary>
    public static bool IsAssignableRole(WorkspaceRole role) => role is WorkspaceRole.Admin or WorkspaceRole.Member or WorkspaceRole.Viewer;

    /// <summary>Admins may not change/remove other Admins; only the Owner can.</summary>
    public static bool CanManageMember(WorkspaceRole actor, WorkspaceRole target) =>
        target != WorkspaceRole.Owner &&
        (actor == WorkspaceRole.Owner || (actor == WorkspaceRole.Admin && target is WorkspaceRole.Member or WorkspaceRole.Viewer));

    /// <summary>Admins may only grant Member/Viewer; the Owner may grant Admin too.</summary>
    public static bool CanGrantRole(WorkspaceRole actor, WorkspaceRole granted) =>
        IsAssignableRole(granted) &&
        (actor == WorkspaceRole.Owner || (actor == WorkspaceRole.Admin && granted is WorkspaceRole.Member or WorkspaceRole.Viewer));

    public static IReadOnlyList<string> PermittedWorkspaceActions(WorkspaceRole role) =>
        Enum.GetValues<WorkspaceAction>().Where(a => Can(role, a)).Select(a => a.ToString()).ToList();

    public static IReadOnlyList<string> PermittedProjectActions(ProjectPermission p)
    {
        var list = new List<string>();
        if (p >= ProjectPermission.View) list.AddRange(["View", "ViewTasks", "ViewDeliverables"]);
        if (p >= ProjectPermission.Edit) list.AddRange(["CreateTask", "EditTask", "Comment", "UploadAttachment", "LogTime", "CreateDeliverable"]);
        if (p >= ProjectPermission.Manage) list.AddRange(["EditProject", "ArchiveProject", "ManageMembers", "ManageColumns", "PublishDeliverable", "DeleteTask"]);
        return list;
    }
}
