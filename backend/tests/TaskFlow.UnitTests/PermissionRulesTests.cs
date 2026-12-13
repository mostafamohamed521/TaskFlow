using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.UnitTests;

/// <summary>The workspace/project role matrix from docs/PERMISSIONS.md, asserted cell by cell.</summary>
public class PermissionRulesTests
{
    [Theory]
    //                 action                              Owner  Admin  Member Viewer
    [InlineData(WorkspaceAction.View,                     true,  true,  true,  true)]
    [InlineData(WorkspaceAction.EditSettings,             true,  true,  false, false)]
    [InlineData(WorkspaceAction.Archive,                  true,  false, false, false)]
    [InlineData(WorkspaceAction.TransferOwnership,        true,  false, false, false)]
    [InlineData(WorkspaceAction.ManageMembers,            true,  true,  false, false)]
    [InlineData(WorkspaceAction.InviteMembers,            true,  true,  false, false)]
    [InlineData(WorkspaceAction.ViewInvitations,          true,  true,  false, false)]
    [InlineData(WorkspaceAction.CreateProject,            true,  true,  true,  false)]
    [InlineData(WorkspaceAction.ViewAllProjects,          true,  true,  false, false)]
    [InlineData(WorkspaceAction.ManageClients,            true,  true,  false, false)]
    [InlineData(WorkspaceAction.ViewClients,              true,  true,  true,  false)]
    [InlineData(WorkspaceAction.ViewTeamReports,          true,  true,  false, false)]
    [InlineData(WorkspaceAction.ManageCalendar,           true,  true,  true,  false)]
    public void Workspace_role_matrix(WorkspaceAction action, bool owner, bool admin, bool member, bool viewer)
    {
        Assert.Equal(owner, PermissionRules.Can(WorkspaceRole.Owner, action));
        Assert.Equal(admin, PermissionRules.Can(WorkspaceRole.Admin, action));
        Assert.Equal(member, PermissionRules.Can(WorkspaceRole.Member, action));
        Assert.Equal(viewer, PermissionRules.Can(WorkspaceRole.Viewer, action));
    }

    [Theory]
    [InlineData(null, ProjectVisibility.Workspace, null, ProjectPermission.None)]
    [InlineData(null, ProjectVisibility.Workspace, ProjectAccessLevel.Manager, ProjectPermission.None)] // stale project row without workspace membership
    [InlineData(WorkspaceRole.Owner, ProjectVisibility.Private, null, ProjectPermission.Manage)]
    [InlineData(WorkspaceRole.Admin, ProjectVisibility.Private, null, ProjectPermission.Manage)]
    [InlineData(WorkspaceRole.Member, ProjectVisibility.Private, null, ProjectPermission.None)]
    [InlineData(WorkspaceRole.Member, ProjectVisibility.Workspace, null, ProjectPermission.View)]
    [InlineData(WorkspaceRole.Member, ProjectVisibility.Private, ProjectAccessLevel.Editor, ProjectPermission.Edit)]
    [InlineData(WorkspaceRole.Member, ProjectVisibility.Workspace, ProjectAccessLevel.Manager, ProjectPermission.Manage)]
    [InlineData(WorkspaceRole.Member, ProjectVisibility.Workspace, ProjectAccessLevel.Viewer, ProjectPermission.View)]
    [InlineData(WorkspaceRole.Viewer, ProjectVisibility.Workspace, null, ProjectPermission.View)]
    [InlineData(WorkspaceRole.Viewer, ProjectVisibility.Private, null, ProjectPermission.None)]
    [InlineData(WorkspaceRole.Viewer, ProjectVisibility.Private, ProjectAccessLevel.Manager, ProjectPermission.View)] // viewers are capped
    public void Effective_project_permission(WorkspaceRole? role, ProjectVisibility visibility, ProjectAccessLevel? access, ProjectPermission expected) =>
        Assert.Equal(expected, PermissionRules.EffectiveProjectPermission(role, visibility, access));

    [Fact]
    public void Owner_role_is_never_assignable_or_manageable()
    {
        Assert.False(PermissionRules.IsAssignableRole(WorkspaceRole.Owner));
        Assert.False(PermissionRules.CanGrantRole(WorkspaceRole.Owner, WorkspaceRole.Owner));
        Assert.False(PermissionRules.CanManageMember(WorkspaceRole.Owner, WorkspaceRole.Owner));
        Assert.False(PermissionRules.CanManageMember(WorkspaceRole.Admin, WorkspaceRole.Owner));
    }

    [Theory]
    [InlineData(WorkspaceRole.Owner, WorkspaceRole.Admin, true)]
    [InlineData(WorkspaceRole.Owner, WorkspaceRole.Member, true)]
    [InlineData(WorkspaceRole.Admin, WorkspaceRole.Admin, false)]
    [InlineData(WorkspaceRole.Admin, WorkspaceRole.Member, true)]
    [InlineData(WorkspaceRole.Admin, WorkspaceRole.Viewer, true)]
    [InlineData(WorkspaceRole.Member, WorkspaceRole.Viewer, false)]
    [InlineData(WorkspaceRole.Viewer, WorkspaceRole.Viewer, false)]
    public void Granting_and_managing_roles(WorkspaceRole actor, WorkspaceRole target, bool allowed)
    {
        Assert.Equal(allowed, PermissionRules.CanGrantRole(actor, target));
        Assert.Equal(allowed, PermissionRules.CanManageMember(actor, target));
    }

    [Fact]
    public void Permitted_actions_are_monotonic_with_permission()
    {
        var view = PermissionRules.PermittedProjectActions(ProjectPermission.View);
        var edit = PermissionRules.PermittedProjectActions(ProjectPermission.Edit);
        var manage = PermissionRules.PermittedProjectActions(ProjectPermission.Manage);
        Assert.Subset(edit.ToHashSet(), view.ToHashSet());
        Assert.Subset(manage.ToHashSet(), edit.ToHashSet());
        Assert.DoesNotContain("EditTask", view);
        Assert.Contains("PublishDeliverable", manage);
        Assert.DoesNotContain("PublishDeliverable", edit);
    }
}
