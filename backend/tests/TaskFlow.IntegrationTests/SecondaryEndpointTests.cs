using System.Globalization;
using System.Net;
using System.Text;
using TaskFlow.IntegrationTests.Infrastructure;

namespace TaskFlow.IntegrationTests;

/// <summary>Happy-path + basic authorization coverage for the endpoints not exercised by the scenario test classes.</summary>
public class SecondaryEndpointTests(TaskFlowApiFactory factory) : IClassFixture<TaskFlowApiFactory>
{
    private static string Iso(DateTime d) => d.ToString("yyyy-MM-ddTHH:mm:ssZ", CultureInfo.InvariantCulture);

    [Fact]
    public async Task Account_endpoints()
    {
        var user = await TestApi.SignedInUserAsync(factory, "acct");
        (await user.PostAsync("/api/v1/auth/csrf-token")).Expect(HttpStatusCode.OK);
        (await user.PostAsync("/api/v1/auth/resend-verification", new { email = user.Email })).Expect(HttpStatusCode.OK);
        Assert.Equal("UTC", (await user.GetAsync("/api/v1/users/me/preferences")).Expect(HttpStatusCode.OK).Str("timeZone"));
        Assert.True((await user.GetAsync("/api/v1/users/me/notification-preferences")).Expect(HttpStatusCode.OK).Bool("notifyTaskAssigned"));

        (await user.UploadAsync("/api/v1/users/me/avatar", "a.png", TestApi.PngBytes, "PUT")).Expect(HttpStatusCode.OK);
        (await user.DeleteAsync("/api/v1/users/me/avatar")).Expect(HttpStatusCode.NoContent);
        (await user.GetAsync($"/api/v1/users/{user.Id}/avatar")).Expect(HttpStatusCode.NotFound);

        // E-mail change: wrong password rejected; correct password sends a confirmation link to the NEW address.
        var newEmail = $"changed-{Guid.NewGuid():N}@test.local";
        (await user.PostAsync("/api/v1/users/me/email", new { newEmail, currentPassword = "Wrong1Password" })).Expect(HttpStatusCode.BadRequest);
        (await user.PostAsync("/api/v1/users/me/email", new { newEmail, currentPassword = user.Password })).Expect(HttpStatusCode.OK);
        var link = TestApi.LinkQuery(factory, newEmail, "confirm-email-change");
        (await user.PostAsync("/api/v1/auth/confirm-email-change", new { userId = link["userId"], newEmail = link["email"], token = link["token"] })).Expect(HttpStatusCode.OK);
        Assert.Equal(newEmail, (await user.GetAsync("/api/v1/users/me")).Str("email"));

        (await user.PostAsync("/api/v1/auth/sign-out-everywhere")).Expect(HttpStatusCode.OK);
        (await user.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Workspace_secondary_endpoints()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "wsec");
        var invitee = await TestApi.SignedInUserAsync(factory, "wsec-inv");
        var decliner = await TestApi.SignedInUserAsync(factory, "wsec-dec");
        var ws = await TestApi.CreateWorkspaceAsync(owner);

        (await owner.UploadAsync($"/api/v1/workspaces/{ws}/icon", "icon.png", TestApi.PngBytes, "PUT")).Expect(HttpStatusCode.OK);
        var icon = await owner.DownloadAsync($"/api/v1/workspaces/{ws}/icon");
        Assert.Equal(HttpStatusCode.OK, icon.Status);
        (await invitee.GetAsync($"/api/v1/workspaces/{ws}/icon")).Expect(HttpStatusCode.NotFound);
        (await owner.DeleteAsync($"/api/v1/workspaces/{ws}/icon")).Expect(HttpStatusCode.NoContent);
        Assert.Equal(1, (await owner.GetAsync($"/api/v1/workspaces/{ws}/activity")).Expect(HttpStatusCode.OK).Int("totalCount"));

        // Onboarding: pending invitations listed for the invitee's own e-mail, accepted / declined by id.
        await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = invitee.Email, role = "Member" });
        await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = decliner.Email, role = "Member" });
        var mine = (await invitee.GetAsync("/api/v1/users/me/invitations")).Expect(HttpStatusCode.OK).Data!.AsArray();
        var invitationId = Guid.Parse(Assert.Single(mine)!["id"]!.ToString());
        (await decliner.PostAsync($"/api/v1/users/me/invitations/{invitationId}/accept")).Expect(HttpStatusCode.NotFound); // not theirs
        (await invitee.PostAsync($"/api/v1/users/me/invitations/{invitationId}/accept")).Expect(HttpStatusCode.OK);
        var declinerInvite = Guid.Parse((await decliner.GetAsync("/api/v1/users/me/invitations")).Data!.AsArray()[0]!["id"]!.ToString());
        (await decliner.PostAsync($"/api/v1/users/me/invitations/{declinerInvite}/reject")).Expect(HttpStatusCode.OK);
        Assert.Empty((await decliner.GetAsync("/api/v1/users/me/invitations")).Data!.AsArray());

        var third = await TestApi.SignedInUserAsync(factory, "wsec-third");
        await owner.PostAsync($"/api/v1/workspaces/{ws}/invitations", new { email = third.Email, role = "Viewer" });
        var token = TestApi.LinkQuery(factory, third.Email, "team-invitation")["token"]!;
        (await third.PostAsync($"/api/v1/invitations/{token}/reject")).Expect(HttpStatusCode.OK);
        (await third.PostAsync($"/api/v1/invitations/{token}/accept")).Expect(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Project_task_and_kanban_secondary_endpoints()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "ptsec");
        var member = await TestApi.SignedInUserAsync(factory, "ptsec-m");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        await TestApi.AddMemberAsync(factory, owner, ws, member, "Member");
        var project = await TestApi.CreateProjectAsync(owner, ws, "Secondary", memberIds: [member.Id]);

        Assert.Equal(1, (await owner.GetAsync($"/api/v1/projects?workspaceId={ws}")).Int("totalCount"));
        (await owner.PatchAsync($"/api/v1/projects/{project}/members/{member.Id}", new { accessLevel = "Viewer" })).Expect(HttpStatusCode.OK);
        (await member.PostAsync($"/api/v1/projects/{project}/tasks", new { title = "x" })).Expect(HttpStatusCode.Forbidden);
        (await owner.PatchAsync($"/api/v1/projects/{project}/members/{member.Id}", new { accessLevel = "Editor" })).Expect(HttpStatusCode.OK);
        Assert.True((await owner.GetAsync($"/api/v1/projects/{project}/activity")).Int("totalCount") >= 3);

        var task = await TestApi.CreateTaskAsync(owner, project, "Secondary task", new { assigneeIds = new[] { member.Id } });
        (await owner.DeleteAsync($"/api/v1/tasks/{task}/assignees/{member.Id}")).Expect(HttpStatusCode.NoContent);
        var i1 = (await owner.PostAsync($"/api/v1/tasks/{task}/checklist", new { title = "a" })).Id;
        var i2 = (await owner.PostAsync($"/api/v1/tasks/{task}/checklist", new { title = "b" })).Id;
        var reordered = (await owner.PostAsync($"/api/v1/tasks/{task}/checklist/reorder", new { itemIds = new[] { i2, i1 } })).Expect(HttpStatusCode.OK);
        Assert.Equal(i2, Guid.Parse(reordered.Data!.AsArray()[0]!["id"]!.ToString()));
        (await owner.PostAsync($"/api/v1/tasks/{task}/checklist/reorder", new { itemIds = new[] { i2 } })).Expect(HttpStatusCode.BadRequest);

        var att = (await owner.UploadAsync($"/api/v1/tasks/{task}/attachments", "n.txt", Encoding.UTF8.GetBytes("n"))).Expect(HttpStatusCode.Created).Id;
        Assert.Single((await owner.GetAsync($"/api/v1/tasks/{task}/attachments")).Data!.AsArray());
        Assert.Equal(HttpStatusCode.OK, (await member.DownloadAsync($"/api/v1/attachments/{att}/download")).Status);
        (await member.DeleteAsync($"/api/v1/attachments/{att}")).Expect(HttpStatusCode.Forbidden);   // not uploader, not manager
        (await owner.DeleteAsync($"/api/v1/attachments/{att}")).Expect(HttpStatusCode.NoContent);

        (await owner.PostAsync($"/api/v1/tasks/{task}/archive")).Expect(HttpStatusCode.OK);
        (await owner.PatchAsync($"/api/v1/tasks/{task}", new { title = "blocked" })).Expect(HttpStatusCode.Conflict);
        (await owner.PostAsync($"/api/v1/tasks/{task}/restore")).Expect(HttpStatusCode.OK);
        Assert.True((await owner.GetAsync($"/api/v1/tasks/{task}/activity")).Int("totalCount") >= 5);

        var other = await TestApi.CreateTaskAsync(owner, project, "Prereq");
        (await owner.PostAsync($"/api/v1/tasks/{task}/dependencies", new { dependsOnTaskId = other })).Expect(HttpStatusCode.OK);
        Assert.Single((await owner.GetAsync($"/api/v1/tasks/{task}/dependencies")).Data!.AsArray());
        (await owner.DeleteAsync($"/api/v1/tasks/{task}/dependencies/{other}")).Expect(HttpStatusCode.NoContent);

        // Columns: create unmapped "Backlog" at position 0, make it default, rename, then delete moving cards.
        var backlog = (await owner.PostAsync($"/api/v1/projects/{project}/kanban/columns", new { name = "Backlog", position = 0 })).Expect(HttpStatusCode.Created).Id;
        (await owner.PostAsync($"/api/v1/projects/{project}/kanban/columns", new { name = "backlog" })).Expect(HttpStatusCode.Conflict);
        (await member.PostAsync($"/api/v1/projects/{project}/kanban/columns", new { name = "Nope" })).Expect(HttpStatusCode.Forbidden);
        (await owner.PatchAsync($"/api/v1/kanban/columns/{backlog}", new { name = "Icebox", isDefault = true })).Expect(HttpStatusCode.OK);
        var parked = await TestApi.CreateTaskAsync(owner, project, "Parked");
        Assert.Equal("Todo", (await owner.GetAsync($"/api/v1/tasks/{parked}")).Str("status"));   // unmapped column keeps default status
        var columns = (await owner.GetAsync($"/api/v1/projects/{project}/kanban/columns")).Data!.AsArray();
        var done = Guid.Parse(columns.First(c => c!["name"]!.ToString() == "Done")!["id"]!.ToString());
        (await owner.DeleteAsync($"/api/v1/kanban/columns/{backlog}?moveTasksTo={done}")).Expect(HttpStatusCode.NoContent);
        Assert.Equal("Done", (await owner.GetAsync($"/api/v1/tasks/{parked}")).Str("status"));

        (await owner.DeleteAsync($"/api/v1/projects/{project}/members/{member.Id}")).Expect(HttpStatusCode.NoContent);
        (await member.PostAsync($"/api/v1/projects/{project}/tasks", new { title = "after removal" })).Expect(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Time_calendar_and_notification_secondary_endpoints()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "tcsec");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        var project = await TestApi.CreateProjectAsync(owner, ws);

        (await owner.PostAsync("/api/v1/timers/start", new { projectId = project })).Expect(HttpStatusCode.OK);
        (await owner.DeleteAsync("/api/v1/timers/active")).Expect(HttpStatusCode.NoContent);
        Assert.Null((await owner.GetAsync("/api/v1/timers/active")).Node("active"));

        var start = DateTime.UtcNow.AddHours(-3);
        var entry = (await owner.PostAsync("/api/v1/time-entries", new { projectId = project, startedAt = Iso(start), endedAt = Iso(start.AddHours(1)) })).Id;
        (await owner.DeleteAsync($"/api/v1/time-entries/{entry}")).Expect(HttpStatusCode.NoContent);
        (await owner.GetAsync($"/api/v1/time-entries/{entry}")).Expect(HttpStatusCode.NotFound);

        var ev = (await owner.PostAsync("/api/v1/calendar/events", new { workspaceId = ws, title = "Review", startAt = Iso(start), endAt = Iso(start.AddHours(1)), visibility = "Private" }))
            .Expect(HttpStatusCode.Created).Id;
        Assert.Equal("Review", (await owner.GetAsync($"/api/v1/calendar/events/{ev}")).Str("title"));
        (await owner.PatchAsync($"/api/v1/calendar/events/{ev}", new { title = "Design review" })).Expect(HttpStatusCode.OK);
        (await owner.PatchAsync($"/api/v1/calendar/events/{ev}", new { endAt = Iso(start.AddHours(-1)) })).Expect(HttpStatusCode.BadRequest);
        var stranger = await TestApi.SignedInUserAsync(factory, "tcsec-x");
        (await stranger.GetAsync($"/api/v1/calendar/events/{ev}")).Expect(HttpStatusCode.NotFound);
        (await owner.DeleteAsync($"/api/v1/calendar/events/{ev}")).Expect(HttpStatusCode.NoContent);

        var member = await TestApi.SignedInUserAsync(factory, "tcsec-m");
        await TestApi.AddMemberAsync(factory, owner, ws, member, "Member");
        var notes = (await owner.GetAsync("/api/v1/notifications")).Expect(HttpStatusCode.OK);
        var id = notes.GuidOf("items.0.id");    // "invitation accepted"
        (await member.DeleteAsync($"/api/v1/notifications/{id}")).Expect(HttpStatusCode.NotFound);
        (await owner.DeleteAsync($"/api/v1/notifications/{id}")).Expect(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Client_and_deliverable_secondary_endpoints()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "cdsec");
        var portalUser = await TestApi.SignedInUserAsync(factory, "cdsec-p");
        var decliner = await TestApi.SignedInUserAsync(factory, "cdsec-d");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        var project = await TestApi.CreateProjectAsync(owner, ws);
        var client = (await owner.PostAsync("/api/v1/clients", new { workspaceId = ws, displayName = "Delta Co", contactEmail = "Ops@Delta.test" })).Expect(HttpStatusCode.Created).Id;

        var contact = (await owner.PostAsync($"/api/v1/clients/{client}/contacts", new { fullName = "Dina Delta", email = "dina@delta.test", isPrimary = true })).Expect(HttpStatusCode.Created).Id;
        (await owner.PutAsync($"/api/v1/clients/{client}/contacts/{contact}", new { fullName = "Dina D.", isPrimary = true })).Expect(HttpStatusCode.OK);
        Assert.Equal("Dina D.", (await owner.GetAsync($"/api/v1/clients/{client}")).Str("contacts.0.fullName"));
        (await owner.DeleteAsync($"/api/v1/clients/{client}/contacts/{contact}")).Expect(HttpStatusCode.NoContent);

        var inv = (await owner.PostAsync($"/api/v1/clients/{client}/invitations", new { email = decliner.Email })).Expect(HttpStatusCode.Created).Id;
        var declineToken = TestApi.LinkQuery(factory, decliner.Email, "client-invitation")["token"]!;
        Assert.Equal("Pending", (await TestApi.Anonymous(factory).GetAsync($"/api/v1/client-invitations/{declineToken}")).Expect(HttpStatusCode.OK).Str("status"));
        (await decliner.PostAsync($"/api/v1/client-invitations/{declineToken}/reject")).Expect(HttpStatusCode.OK);
        (await owner.DeleteAsync($"/api/v1/clients/{client}/invitations/{inv}")).Expect(HttpStatusCode.Conflict);   // no longer pending

        await owner.PostAsync($"/api/v1/clients/{client}/invitations", new { email = portalUser.Email });
        var token = TestApi.LinkQuery(factory, portalUser.Email, "client-invitation")["token"]!;
        (await portalUser.PostAsync($"/api/v1/client-invitations/{token}/accept")).Expect(HttpStatusCode.OK);
        await owner.PostAsync($"/api/v1/clients/{client}/projects/{project}/access");
        Assert.Single((await owner.GetAsync($"/api/v1/clients/{client}/projects")).Data!.AsArray());

        var d = (await owner.PostAsync($"/api/v1/projects/{project}/deliverables", new { title = "Brochure" })).Id;
        var v = (await owner.UploadAsync($"/api/v1/deliverables/{d}/versions", "b.pdf", Encoding.ASCII.GetBytes("%PDF-1.4"), fields: new Dictionary<string, string> { ["notes"] = "first" })).Id;
        Assert.Single((await owner.GetAsync($"/api/v1/projects/{project}/deliverables")).Data!.AsArray());
        Assert.Single((await owner.GetAsync($"/api/v1/deliverables/{d}/versions")).Data!.AsArray());
        await owner.PostAsync($"/api/v1/deliverables/{d}/publish", new { versionId = v });
        Assert.Equal("Client", (await portalUser.GetAsync($"/api/v1/client-portal/deliverables/{d}")).Str("viewer"));

        (await portalUser.PostAsync($"/api/v1/deliverables/{d}/change-requests", new { description = "Please add pricing page", versionId = v })).Expect(HttpStatusCode.Created);
        (await owner.PostAsync($"/api/v1/deliverables/{d}/change-requests", new { description = "Internal note to fix" })).Expect(HttpStatusCode.Created);
        Assert.Single((await portalUser.GetAsync($"/api/v1/deliverables/{d}/change-requests")).Data!.AsArray());   // own client's only
        Assert.Equal(2, (await owner.GetAsync($"/api/v1/deliverables/{d}/change-requests")).Data!.AsArray().Count);
        Assert.Empty((await owner.GetAsync($"/api/v1/deliverables/{d}/reviews")).Data!.AsArray());

        (await owner.DeleteAsync($"/api/v1/clients/{client}/users/{portalUser.Id}")).Expect(HttpStatusCode.NoContent);
        (await portalUser.GetAsync($"/api/v1/deliverables/{d}")).Expect(HttpStatusCode.NotFound);

        (await owner.PostAsync($"/api/v1/deliverables/{d}/archive")).Expect(HttpStatusCode.OK);
        (await owner.PostAsync($"/api/v1/deliverables/{d}/publish", new { versionId = v })).Expect(HttpStatusCode.Conflict);
    }
}
