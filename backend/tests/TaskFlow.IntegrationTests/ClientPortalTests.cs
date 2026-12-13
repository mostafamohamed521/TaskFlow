using System.Net;
using System.Text;
using Microsoft.EntityFrameworkCore;
using TaskFlow.IntegrationTests.Infrastructure;

namespace TaskFlow.IntegrationTests;

public class ClientPortalTests(TaskFlowApiFactory factory) : IClassFixture<TaskFlowApiFactory>
{
    private sealed record World(TestUser Owner, TestUser ClientA, TestUser ClientB, Guid Ws, Guid ProjectA, Guid ProjectB, Guid ClientAId, Guid ClientBId);

    private async Task<World> WorldAsync()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "cowner");
        var clientA = await TestApi.SignedInUserAsync(factory, "clienta");
        var clientB = await TestApi.SignedInUserAsync(factory, "clientb");
        var ws = await TestApi.CreateWorkspaceAsync(owner, "Agency");
        var projectA = await TestApi.CreateProjectAsync(owner, ws, "Brand A");
        var projectB = await TestApi.CreateProjectAsync(owner, ws, "Brand B");
        var aId = await CreateClientAsync(owner, ws, "Client A", clientA);
        var bId = await CreateClientAsync(owner, ws, "Client B", clientB);
        (await owner.PostAsync($"/api/v1/clients/{aId}/projects/{projectA}/access")).Expect(HttpStatusCode.Created);
        (await owner.PostAsync($"/api/v1/clients/{bId}/projects/{projectB}/access")).Expect(HttpStatusCode.Created);
        return new World(owner, clientA, clientB, ws, projectA, projectB, aId, bId);
    }

    private async Task<Guid> CreateClientAsync(TestUser owner, Guid ws, string name, TestUser portalUser)
    {
        var id = (await owner.PostAsync("/api/v1/clients", new { workspaceId = ws, displayName = name, contactEmail = portalUser.Email })).Expect(HttpStatusCode.Created).Id;
        (await owner.PostAsync($"/api/v1/clients/{id}/invitations", new { email = portalUser.Email })).Expect(HttpStatusCode.Created);
        var token = TestApi.LinkQuery(factory, portalUser.Email, "client-invitation")["token"]!;
        (await portalUser.PostAsync($"/api/v1/client-invitations/{token}/accept")).Expect(HttpStatusCode.OK);
        Assert.Equal("invitation_used", (await portalUser.PostAsync($"/api/v1/client-invitations/{token}/accept")).Expect(HttpStatusCode.Conflict).Code);
        return id;
    }

    private async Task<(Guid DeliverableId, Guid V1, Guid V2)> DeliverableWithTwoVersionsAsync(TestUser owner, Guid project)
    {
        var d = (await owner.PostAsync($"/api/v1/projects/{project}/deliverables", new { title = "Logo concepts" })).Expect(HttpStatusCode.Created).Id;
        var v1 = (await owner.UploadAsync($"/api/v1/deliverables/{d}/versions", "logo-v1.png", TestApi.PngBytes)).Expect(HttpStatusCode.Created);
        var v2 = (await owner.UploadAsync($"/api/v1/deliverables/{d}/versions", "logo-v2.pdf", Encoding.ASCII.GetBytes("%PDF-1.7 draft"))).Expect(HttpStatusCode.Created);
        Assert.Equal(1, v1.Int("versionNumber"));
        Assert.Equal(2, v2.Int("versionNumber"));
        return (d, v1.Id, v2.Id);
    }

    [Fact]
    public async Task Client_users_never_inherit_internal_access()
    {
        var w = await WorldAsync();
        var task = await TestApi.CreateTaskAsync(w.Owner, w.ProjectA, "Internal only");
        await w.Owner.PostAsync($"/api/v1/tasks/{task}/comments", new { body = "private internal comment" });

        var portal = (await w.ClientA.GetAsync("/api/v1/client-portal/projects")).Expect(HttpStatusCode.OK).Data!.AsArray();
        Assert.Single(portal);
        Assert.Equal(w.ProjectA, Guid.Parse(portal[0]!["projectId"]!.ToString()));
        Assert.Null(portal[0]!["progressPercent"]);   // no internal metrics in portal payloads

        (await w.ClientA.GetAsync($"/api/v1/projects/{w.ProjectA}")).Expect(HttpStatusCode.NotFound);
        (await w.ClientA.GetAsync($"/api/v1/projects/{w.ProjectA}/tasks")).Expect(HttpStatusCode.NotFound);
        (await w.ClientA.GetAsync($"/api/v1/tasks/{task}")).Expect(HttpStatusCode.NotFound);
        (await w.ClientA.GetAsync($"/api/v1/tasks/{task}/comments")).Expect(HttpStatusCode.NotFound);
        (await w.ClientA.GetAsync($"/api/v1/workspaces/{w.Ws}")).Expect(HttpStatusCode.NotFound);
        (await w.ClientA.GetAsync($"/api/v1/clients?workspaceId={w.Ws}")).Expect(HttpStatusCode.NotFound);
        (await w.ClientA.GetAsync($"/api/v1/time-entries?workspaceId={w.Ws}&allUsers=true")).Expect(HttpStatusCode.NotFound);
        Assert.Equal(0, (await w.ClientA.GetAsync("/api/v1/workspaces")).Int("totalCount"));
        Assert.Empty((await w.ClientA.GetAsync("/api/v1/search?q=Internal")).Data!["hits"]!.AsArray());
        Assert.True((await w.ClientA.GetAsync("/api/v1/auth/me")).Bool("isClientUser"));
    }

    [Fact]
    public async Task Client_A_cannot_reach_client_B_projects_or_deliverables()
    {
        var w = await WorldAsync();
        var (d, v1, _) = await DeliverableWithTwoVersionsAsync(w.Owner, w.ProjectB);
        (await w.Owner.PostAsync($"/api/v1/deliverables/{d}/publish", new { versionId = v1 })).Expect(HttpStatusCode.OK);

        (await w.ClientB.GetAsync($"/api/v1/client-portal/projects/{w.ProjectB}")).Expect(HttpStatusCode.OK);
        (await w.ClientA.GetAsync($"/api/v1/client-portal/projects/{w.ProjectB}")).Expect(HttpStatusCode.NotFound);
        (await w.ClientA.GetAsync($"/api/v1/deliverables/{d}")).Expect(HttpStatusCode.NotFound);
        Assert.Equal(HttpStatusCode.NotFound, (await w.ClientA.DownloadAsync($"/api/v1/deliverables/{d}/versions/{v1}/download")).Status);
        (await w.ClientA.PostAsync($"/api/v1/deliverables/{d}/reviews", new { versionId = v1, decision = "Approved" })).Expect(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Unpublished_versions_are_invisible_and_undownloadable_for_clients()
    {
        var w = await WorldAsync();
        var (d, v1, v2) = await DeliverableWithTwoVersionsAsync(w.Owner, w.ProjectA);

        (await w.ClientA.GetAsync($"/api/v1/deliverables/{d}")).Expect(HttpStatusCode.NotFound);   // nothing published yet
        (await w.Owner.PostAsync($"/api/v1/deliverables/{d}/publish", new { versionId = v1 })).Expect(HttpStatusCode.OK);

        var view = (await w.ClientA.GetAsync($"/api/v1/deliverables/{d}")).Expect(HttpStatusCode.OK);
        Assert.Equal("Client", view.Str("viewer"));
        Assert.Single(view.Node("versions")!.AsArray());
        Assert.Null(view.Node("rowVersion"));
        Assert.Equal(HttpStatusCode.OK, (await w.ClientA.DownloadAsync($"/api/v1/deliverables/{d}/versions/{v1}/download")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await w.ClientA.DownloadAsync($"/api/v1/deliverables/{d}/versions/{v2}/download")).Status);
        Assert.Equal(HttpStatusCode.OK, (await w.Owner.DownloadAsync($"/api/v1/deliverables/{d}/versions/{v2}/download")).Status);
        (await w.ClientA.PostAsync($"/api/v1/deliverables/{d}/reviews", new { versionId = v2, decision = "Approved" })).Expect(HttpStatusCode.NotFound);

        // Clients cannot upload, publish or edit.
        (await w.ClientA.PostAsync($"/api/v1/deliverables/{d}/publish", new { versionId = v1 })).Expect(HttpStatusCode.Forbidden);
        (await w.ClientA.PatchAsync($"/api/v1/deliverables/{d}", new { title = "hacked" })).Expect(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Review_state_machine_identity_and_repeat_rules()
    {
        var w = await WorldAsync();
        var (d, v1, v2) = await DeliverableWithTwoVersionsAsync(w.Owner, w.ProjectA);
        (await w.Owner.PostAsync($"/api/v1/deliverables/{d}/publish", new { versionId = v1 })).Expect(HttpStatusCode.OK);
        Assert.Equal("already_published", (await w.Owner.PostAsync($"/api/v1/deliverables/{d}/publish", new { versionId = v1 })).Expect(HttpStatusCode.Conflict).Code);

        // Internal users cannot forge a client approval.
        (await w.Owner.PostAsync($"/api/v1/deliverables/{d}/reviews", new { versionId = v1, decision = "Approved" })).Expect(HttpStatusCode.Forbidden);

        var changes = (await w.ClientA.PostAsync($"/api/v1/deliverables/{d}/reviews",
            new { versionId = v1, decision = "ChangesRequested", comment = "Bigger logo", reviewerUserId = w.Owner.Id })).Expect(HttpStatusCode.Created);
        Assert.Equal(w.ClientA.Id, changes.GuidOf("reviewerUserId"));   // body field ignored, identity from cookie

        var detail = (await w.Owner.GetAsync($"/api/v1/deliverables/{d}")).Expect(HttpStatusCode.OK);
        Assert.Equal("ChangesRequested", detail.Str("status"));
        Assert.Single(detail.Node("changeRequests")!.AsArray());

        var again = await w.ClientA.PostAsync($"/api/v1/deliverables/{d}/reviews", new { versionId = v1, decision = "Approved" });
        again.Expect(HttpStatusCode.Conflict);
        Assert.Equal("invalid_transition", again.Code);

        (await w.Owner.PostAsync($"/api/v1/deliverables/{d}/publish", new { versionId = v2 })).Expect(HttpStatusCode.OK);
        Assert.Equal("not_current_version", (await w.ClientA.PostAsync($"/api/v1/deliverables/{d}/reviews", new { versionId = v1, decision = "Approved" }))
            .Expect(HttpStatusCode.Conflict).Code);
        (await w.ClientA.PostAsync($"/api/v1/deliverables/{d}/reviews", new { versionId = v2, decision = "Approved" })).Expect(HttpStatusCode.Created);
        Assert.Equal("Approved", (await w.ClientA.GetAsync($"/api/v1/deliverables/{d}")).Str("status"));

        // Review history is immutable and kept for both versions.
        Assert.Equal(2, await factory.WithDbAsync(db => db.DeliverableReviews.CountAsync(r => r.DeliverableId == d)));

        // Change request workflow (internal side).
        var crId = Guid.Parse(detail.Node("changeRequests.0.id")!.ToString());
        (await w.ClientA.PatchAsync($"/api/v1/change-requests/{crId}", new { status = "Resolved" })).Expect(HttpStatusCode.Forbidden);
        (await w.Owner.PatchAsync($"/api/v1/change-requests/{crId}", new { status = "Resolved", resolutionNote = "Done in v2" })).Expect(HttpStatusCode.OK);
        (await w.Owner.PatchAsync($"/api/v1/change-requests/{crId}", new { status = "Rejected" })).Expect(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Revoking_access_or_archiving_the_client_takes_effect_immediately()
    {
        var w = await WorldAsync();
        (await w.ClientA.GetAsync($"/api/v1/client-portal/projects/{w.ProjectA}")).Expect(HttpStatusCode.OK);
        (await w.Owner.DeleteAsync($"/api/v1/clients/{w.ClientAId}/projects/{w.ProjectA}/access")).Expect(HttpStatusCode.NoContent);
        (await w.ClientA.GetAsync($"/api/v1/client-portal/projects/{w.ProjectA}")).Expect(HttpStatusCode.NotFound);
        Assert.Empty((await w.ClientA.GetAsync("/api/v1/client-portal/projects")).Data!.AsArray());

        (await w.ClientB.GetAsync($"/api/v1/client-portal/projects/{w.ProjectB}")).Expect(HttpStatusCode.OK);
        (await w.Owner.PatchAsync($"/api/v1/clients/{w.ClientBId}", new { status = "Archived" })).Expect(HttpStatusCode.OK);
        (await w.ClientB.GetAsync($"/api/v1/client-portal/projects/{w.ProjectB}")).Expect(HttpStatusCode.NotFound);

        // Re-granting after a revoke is allowed (history keeps the revoked row).
        (await w.Owner.PostAsync($"/api/v1/clients/{w.ClientAId}/projects/{w.ProjectA}/access")).Expect(HttpStatusCode.Created);
        Assert.Equal(2, await factory.WithDbAsync(db => db.ClientProjectAccesses.CountAsync(a => a.ClientId == w.ClientAId)));
    }

    [Fact]
    public async Task Grants_cannot_cross_workspaces_and_duplicates_conflict()
    {
        var w = await WorldAsync();
        var otherOwner = await TestApi.SignedInUserAsync(factory, "otherowner");
        var otherWs = await TestApi.CreateWorkspaceAsync(otherOwner, "Other agency");
        var foreignProject = await TestApi.CreateProjectAsync(otherOwner, otherWs, "Foreign");

        (await w.Owner.PostAsync($"/api/v1/clients/{w.ClientAId}/projects/{foreignProject}/access")).Expect(HttpStatusCode.NotFound);
        (await otherOwner.PostAsync($"/api/v1/clients/{w.ClientAId}/projects/{foreignProject}/access")).Expect(HttpStatusCode.NotFound);
        Assert.Equal("already_granted", (await w.Owner.PostAsync($"/api/v1/clients/{w.ClientAId}/projects/{w.ProjectA}/access")).Expect(HttpStatusCode.Conflict).Code);
    }

    [Fact]
    public async Task Client_invitations_expire_and_are_bound_to_email()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "ciowner");
        var invitee = await TestApi.SignedInUserAsync(factory, "ciinvitee");
        var someoneElse = await TestApi.SignedInUserAsync(factory, "cielse");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        var client = (await owner.PostAsync("/api/v1/clients", new { workspaceId = ws, displayName = "Expiring Co" })).Expect(HttpStatusCode.Created).Id;
        (await owner.PostAsync($"/api/v1/clients/{client}/invitations", new { email = invitee.Email })).Expect(HttpStatusCode.Created);
        var token = TestApi.LinkQuery(factory, invitee.Email, "client-invitation")["token"]!;

        (await someoneElse.PostAsync($"/api/v1/client-invitations/{token}/accept")).Expect(HttpStatusCode.Forbidden);
        await factory.WithDbAsync(db => db.ClientInvitations.Where(i => i.ClientId == client)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.ExpiresAt, DateTime.UtcNow.AddSeconds(-5))));
        Assert.Equal("invitation_expired", (await invitee.PostAsync($"/api/v1/client-invitations/{token}/accept")).Expect(HttpStatusCode.Conflict).Code);
        Assert.False(await factory.WithDbAsync(db => db.ClientUsers.AnyAsync(u => u.ClientId == client)));
    }

    [Fact]
    public async Task Notifications_are_user_scoped()
    {
        var w = await WorldAsync();
        var (d, v1, _) = await DeliverableWithTwoVersionsAsync(w.Owner, w.ProjectA);
        (await w.Owner.PostAsync($"/api/v1/deliverables/{d}/publish", new { versionId = v1 })).Expect(HttpStatusCode.OK);

        var inbox = (await w.ClientA.GetAsync("/api/v1/notifications?type=DeliverablePublished")).Expect(HttpStatusCode.OK);
        Assert.Equal(1, inbox.Int("totalCount"));
        var notificationId = inbox.GuidOf("items.0.id");
        Assert.Equal(0, (await w.ClientB.GetAsync("/api/v1/notifications?type=DeliverablePublished")).Int("totalCount"));

        (await w.ClientB.PatchAsync($"/api/v1/notifications/{notificationId}/read", null)).Expect(HttpStatusCode.NotFound);
        var before = (await w.ClientA.GetAsync("/api/v1/notifications/unread-count")).Int("unreadCount");
        (await w.ClientA.PatchAsync($"/api/v1/notifications/{notificationId}/read", null)).Expect(HttpStatusCode.OK);
        Assert.Equal(before - 1, (await w.ClientA.GetAsync("/api/v1/notifications/unread-count")).Int("unreadCount"));
        (await w.ClientA.PostAsync("/api/v1/notifications/mark-all-read")).Expect(HttpStatusCode.OK);
        Assert.Equal(0, (await w.ClientA.GetAsync("/api/v1/notifications/unread-count")).Int("unreadCount"));

        (await w.ClientA.PutAsync("/api/v1/users/me/notification-preferences", new
        {
            notifyTaskAssigned = true, notifyTaskComments = true, notifyInvitations = true, notifyDeliverables = false, notifyProjectMembership = true
        })).Expect(HttpStatusCode.OK);
        var (d2, v21, _) = await DeliverableWithTwoVersionsAsync(w.Owner, w.ProjectA);
        (await w.Owner.PostAsync($"/api/v1/deliverables/{d2}/publish", new { versionId = v21 })).Expect(HttpStatusCode.OK);
        Assert.Equal(0, (await w.ClientA.GetAsync("/api/v1/notifications/unread-count")).Int("unreadCount"));
    }
}
