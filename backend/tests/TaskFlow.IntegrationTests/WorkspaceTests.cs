using System.Net;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Features.Workspaces;
using TaskFlow.IntegrationTests.Infrastructure;

namespace TaskFlow.IntegrationTests;

public class WorkspaceTests(TaskFlowApiFactory factory) : IClassFixture<TaskFlowApiFactory>
{
    private async Task<(TestUser Owner, TestUser Admin, TestUser Member, TestUser Viewer, Guid WorkspaceId)> TeamAsync()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "owner");
        var admin = await TestApi.SignedInUserAsync(factory, "admin");
        var member = await TestApi.SignedInUserAsync(factory, "member");
        var viewer = await TestApi.SignedInUserAsync(factory, "viewer");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        await TestApi.AddMemberAsync(factory, owner, ws, admin, "Admin");
        await TestApi.AddMemberAsync(factory, owner, ws, member, "Member");
        await TestApi.AddMemberAsync(factory, owner, ws, viewer, "Viewer");
        return (owner, admin, member, viewer, ws);
    }

    [Fact]
    public async Task Creating_a_workspace_makes_the_creator_owner_atomically()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "creator");
        var r = (await owner.PostAsync("/api/v1/workspaces", new { name = "Acme Studio", type = "Company", timeZone = "Africa/Cairo", currency = "EGP" }))
            .Expect(HttpStatusCode.Created);
        Assert.EndsWith($"/api/v1/workspaces/{r.Id}", r.Raw.Headers.Location!.ToString());
        Assert.Equal("Owner", r.Str("myRole"));
        Assert.StartsWith("acme-studio-", r.Str("slug"));

        var membership = await factory.WithDbAsync(db => db.WorkspaceMembers.SingleAsync(m => m.WorkspaceId == r.Id));
        Assert.Equal(WorkspaceRole.Owner, membership.Role);

        var list = (await owner.GetAsync("/api/v1/workspaces?pageSize=5")).Expect(HttpStatusCode.OK);
        Assert.Equal(1, list.Int("totalCount"));
        Assert.Equal(1, list.Int("items.0.memberCount"));

        var overview = (await owner.GetAsync($"/api/v1/workspaces/{r.Id}/overview")).Expect(HttpStatusCode.OK);
        Assert.Equal(1, overview.Int("counts.members"));
        Assert.NotEmpty(overview.Node("recentActivity")!.AsArray());
    }

    [Fact]
    public async Task Role_matrix_is_enforced_by_the_server()
    {
        var (owner, admin, member, viewer, ws) = await TeamAsync();

        (await member.PatchAsync($"/api/v1/workspaces/{ws}", new { name = "Hijacked" })).Expect(HttpStatusCode.Forbidden);
        (await admin.PatchAsync($"/api/v1/workspaces/{ws}", new { name = "Renamed by admin" })).Expect(HttpStatusCode.OK);
        (await admin.PostAsync($"/api/v1/workspaces/{ws}/archive")).Expect(HttpStatusCode.Forbidden);          // owner-only
        (await viewer.PostAsync($"/api/v1/workspaces/{ws}/projects", new { name = "Viewer project" })).Expect(HttpStatusCode.Forbidden);
        (await member.PostAsync($"/api/v1/workspaces/{ws}/projects", new { name = "Member project" })).Expect(HttpStatusCode.Created);
        (await member.GetAsync($"/api/v1/workspaces/{ws}/invitations")).Expect(HttpStatusCode.Forbidden);
        (await member.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = "x@test.local", role = "Member" })).Expect(HttpStatusCode.Forbidden);
        (await admin.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = $"adm-{Guid.NewGuid():N}@test.local", role = "Admin" })).Expect(HttpStatusCode.Forbidden);
        (await admin.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = $"mem-{Guid.NewGuid():N}@test.local", role = "Member" })).Expect(HttpStatusCode.Created);
        (await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = $"own-{Guid.NewGuid():N}@test.local", role = "Owner" })).Expect(HttpStatusCode.Forbidden);

        // Role values sent by the client are never trusted: a member cannot promote themselves.
        (await member.PatchAsync($"/api/v1/workspaces/{ws}/members/{member.Id}", new { role = "Admin" })).Expect(HttpStatusCode.Forbidden);
        (await admin.PatchAsync($"/api/v1/workspaces/{ws}/members/{member.Id}", new { role = "Viewer" })).Expect(HttpStatusCode.OK);
        (await admin.PatchAsync($"/api/v1/workspaces/{ws}/members/{admin.Id}", new { role = "Member" })).Expect(HttpStatusCode.Forbidden); // admins can't manage admins
    }

    [Fact]
    public async Task Outsiders_get_404_for_existing_workspaces()
    {
        var (_, _, _, _, ws) = await TeamAsync();
        var outsider = await TestApi.SignedInUserAsync(factory, "outsider");
        (await outsider.GetAsync($"/api/v1/workspaces/{ws}")).Expect(HttpStatusCode.NotFound);
        (await outsider.GetAsync($"/api/v1/workspaces/{ws}/members")).Expect(HttpStatusCode.NotFound);
        (await outsider.GetAsync($"/api/v1/workspaces/{Guid.NewGuid()}")).Expect(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Last_owner_cannot_be_removed_or_demoted_but_ownership_can_be_transferred()
    {
        var (owner, admin, member, _, ws) = await TeamAsync();

        var remove = await admin.DeleteAsync($"/api/v1/workspaces/{ws}/members/{owner.Id}");
        remove.Expect(HttpStatusCode.UnprocessableEntity);
        Assert.Equal("last_owner", remove.Code);
        (await owner.DeleteAsync($"/api/v1/workspaces/{ws}/members/{owner.Id}")).Expect(HttpStatusCode.UnprocessableEntity);   // owner can't leave
        (await owner.PatchAsync($"/api/v1/workspaces/{ws}/members/{owner.Id}", new { role = "Admin" })).Expect(HttpStatusCode.UnprocessableEntity);
        (await owner.PatchAsync($"/api/v1/workspaces/{ws}/members/{member.Id}", new { role = "Owner" })).Expect(HttpStatusCode.UnprocessableEntity);
        (await admin.PostAsync($"/api/v1/workspaces/{ws}/transfer-ownership", new { newOwnerUserId = admin.Id })).Expect(HttpStatusCode.Forbidden);

        (await owner.PostAsync($"/api/v1/workspaces/{ws}/transfer-ownership", new { newOwnerUserId = member.Id, currentPassword = owner.Password })).Expect(HttpStatusCode.OK);
        var roles = await factory.WithDbAsync(db => db.WorkspaceMembers.Where(m => m.WorkspaceId == ws).ToDictionaryAsync(m => m.UserId, m => m.Role));
        Assert.Equal(WorkspaceRole.Owner, roles[member.Id]);
        Assert.Equal(WorkspaceRole.Admin, roles[owner.Id]);
        Assert.Single(roles.Values, r => r == WorkspaceRole.Owner);
        Assert.Equal(member.Id, await factory.WithDbAsync(db => db.Workspaces.Where(w => w.Id == ws).Select(w => w.OwnerId).SingleAsync()));

        // Admin can remove a regular member; the member can also leave on their own.
        var extra = await TestApi.SignedInUserAsync(factory, "leaver");
        await TestApi.AddMemberAsync(factory, member, ws, extra, "Member");
        (await extra.DeleteAsync($"/api/v1/workspaces/{ws}/members/{extra.Id}")).Expect(HttpStatusCode.NoContent);
        (await extra.GetAsync($"/api/v1/workspaces/{ws}")).Expect(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Stale_row_version_yields_409()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "concurrency");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        var stale = (await owner.GetAsync($"/api/v1/workspaces/{ws}")).Str("rowVersion");
        (await owner.PatchAsync($"/api/v1/workspaces/{ws}", new { name = "First edit", rowVersion = stale })).Expect(HttpStatusCode.OK);
        var conflict = await owner.PatchAsync($"/api/v1/workspaces/{ws}", new { name = "Second edit", rowVersion = stale });
        conflict.Expect(HttpStatusCode.Conflict);
        Assert.Equal("concurrency_conflict", conflict.Code);
    }

    [Fact]
    public async Task Invitations_are_single_use_hashed_expiring_and_bound_to_email()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "inviter");
        var invitee = await TestApi.SignedInUserAsync(factory, "invitee");
        var intruder = await TestApi.SignedInUserAsync(factory, "intruder");
        var ws = await TestApi.CreateWorkspaceAsync(owner);

        var inv = (await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = invitee.Email.ToUpperInvariant(), role = "Member" })).Expect(HttpStatusCode.Created);
        var dup = await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = invitee.Email, role = "Viewer" });
        dup.Expect(HttpStatusCode.Conflict);
        Assert.Equal("invitation_pending", dup.Code);

        var token = TestApi.LinkQuery(factory, invitee.Email, "team-invitation")["token"]!;
        var stored = await factory.WithDbAsync(db => db.WorkspaceInvitations.SingleAsync(i => i.Id == inv.Id));
        Assert.NotEqual(token, stored.TokenHash);       // only the hash is persisted
        Assert.DoesNotContain(token, stored.TokenHash);

        var preview = (await TestApi.Anonymous(factory).GetAsync($"/api/v1/invitations/{token}")).Expect(HttpStatusCode.OK);
        Assert.DoesNotContain(invitee.Email, preview.Str("emailMasked"));

        var wrongUser = await intruder.PostAsync($"/api/v1/invitations/{token}/accept");
        wrongUser.Expect(HttpStatusCode.Forbidden);
        Assert.Equal("invitation_email_mismatch", wrongUser.Code);

        (await invitee.PostAsync($"/api/v1/invitations/{token}/accept")).Expect(HttpStatusCode.OK);
        var replay = await invitee.PostAsync($"/api/v1/invitations/{token}/accept");
        replay.Expect(HttpStatusCode.Conflict);
        Assert.Equal("invitation_used", replay.Code);

        var memberships = await factory.WithDbAsync(db => db.WorkspaceMembers.CountAsync(m => m.WorkspaceId == ws && m.UserId == invitee.Id));
        Assert.Equal(1, memberships);
        (await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = invitee.Email, role = "Member" })).Expect(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Concurrent_double_accept_creates_one_membership()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "racer-owner");
        var invitee = await TestApi.SignedInUserAsync(factory, "racer");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        (await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = invitee.Email, role = "Member" })).Expect(HttpStatusCode.Created);
        var token = TestApi.LinkQuery(factory, invitee.Email, "team-invitation")["token"]!;

        var results = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => invitee.PostAsync($"/api/v1/invitations/{token}/accept")));
        Assert.Single(results, r => r.Status == HttpStatusCode.OK);
        Assert.All(results.Where(r => r.Status != HttpStatusCode.OK), r => Assert.Equal(HttpStatusCode.Conflict, r.Status));
        Assert.Equal(1, await factory.WithDbAsync(db => db.WorkspaceMembers.CountAsync(m => m.WorkspaceId == ws && m.UserId == invitee.Id)));
    }

    [Fact]
    public async Task Revoked_expired_and_rotated_invitations_cannot_be_used()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "rev-owner");
        var a = await TestApi.SignedInUserAsync(factory, "rev-a");
        var b = await TestApi.SignedInUserAsync(factory, "rev-b");
        var c = await TestApi.SignedInUserAsync(factory, "rev-c");
        var ws = await TestApi.CreateWorkspaceAsync(owner);

        // revoked
        var invA = (await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = a.Email, role = "Member" })).Expect(HttpStatusCode.Created);
        var tokenA = TestApi.LinkQuery(factory, a.Email, "team-invitation")["token"]!;
        (await owner.DeleteAsync($"/api/v1/workspaces/{ws}/invitations/{invA.Id}")).Expect(HttpStatusCode.NoContent);
        Assert.Equal("invitation_revoked", (await a.PostAsync($"/api/v1/invitations/{tokenA}/accept")).Expect(HttpStatusCode.Conflict).Code);

        // expired
        var invB = (await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = b.Email, role = "Member" })).Expect(HttpStatusCode.Created);
        var tokenB = TestApi.LinkQuery(factory, b.Email, "team-invitation")["token"]!;
        await factory.WithDbAsync(db => db.WorkspaceInvitations.Where(i => i.Id == invB.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.ExpiresAt, DateTime.UtcNow.AddMinutes(-1))));
        Assert.Equal("invitation_expired", (await b.PostAsync($"/api/v1/invitations/{tokenB}/accept")).Expect(HttpStatusCode.Conflict).Code);

        // resend rotates the token: the old link no longer resolves
        var invC = (await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = c.Email, role = "Viewer" })).Expect(HttpStatusCode.Created);
        var oldToken = TestApi.LinkQuery(factory, c.Email, "team-invitation")["token"]!;
        (await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations/{invC.Id}/resend")).Expect(HttpStatusCode.OK);
        var newToken = TestApi.LinkQuery(factory, c.Email, "team-invitation")["token"]!;
        Assert.NotEqual(oldToken, newToken);
        (await c.PostAsync($"/api/v1/invitations/{oldToken}/accept")).Expect(HttpStatusCode.NotFound);
        (await c.PostAsync($"/api/v1/invitations/{newToken}/accept")).Expect(HttpStatusCode.OK);
        Assert.Equal("Viewer", (await c.GetAsync($"/api/v1/workspaces/{ws}")).Str("myRole"));
    }

    [Fact]
    public async Task Archiving_makes_workspace_read_only_and_restore_preserves_children()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "archiver");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        var project = await TestApi.CreateProjectAsync(owner, ws);
        await TestApi.CreateTaskAsync(owner, project, "Keep me");

        (await owner.PostAsync($"/api/v1/workspaces/{ws}/archive")).Expect(HttpStatusCode.OK);
        Assert.Equal("workspace_archived", (await owner.PatchAsync($"/api/v1/workspaces/{ws}", new { name = "nope" })).Expect(HttpStatusCode.Conflict).Code);
        (await owner.PostAsync($"/api/v1/projects/{project}/tasks", new { title = "nope" })).Expect(HttpStatusCode.Conflict);
        Assert.Equal(0, (await owner.GetAsync("/api/v1/workspaces")).Int("totalCount"));
        Assert.Equal(1, (await owner.GetAsync("/api/v1/workspaces?archived=true")).Int("totalCount"));
        (await owner.PostAsync($"/api/v1/workspaces/{ws}/archive")).Expect(HttpStatusCode.Conflict);

        (await owner.PostAsync($"/api/v1/workspaces/{ws}/restore")).Expect(HttpStatusCode.OK);
        var tasks = (await owner.GetAsync($"/api/v1/projects/{project}/tasks")).Expect(HttpStatusCode.OK);
        Assert.Equal(1, tasks.Int("totalCount"));
    }

    [Fact]
    public async Task Pagination_contract_is_respected_and_page_size_capped()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "pager");
        for (var i = 0; i < 3; i++) await TestApi.CreateWorkspaceAsync(owner, $"WS {i}");
        var page = (await owner.GetAsync("/api/v1/workspaces?page=2&pageSize=2&sortBy=name")).Expect(HttpStatusCode.OK);
        Assert.Equal(3, page.Int("totalCount"));
        Assert.Equal(2, page.Int("totalPages"));
        Assert.False(page.Bool("hasNextPage"));
        Assert.True(page.Bool("hasPreviousPage"));
        Assert.Single(page.Node("items")!.AsArray());
        (await owner.GetAsync("/api/v1/workspaces?pageSize=1000")).Expect(HttpStatusCode.BadRequest);
    }
}
