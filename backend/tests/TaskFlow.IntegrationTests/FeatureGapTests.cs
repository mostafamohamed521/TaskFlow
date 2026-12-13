using System.Net;
using System.Text;
using TaskFlow.IntegrationTests.Infrastructure;

namespace TaskFlow.IntegrationTests;

public class FeatureGapTests(TaskFlowApiFactory factory) : IClassFixture<TaskFlowApiFactory>
{
    [Fact]
    public async Task Milestones_labels_templates_comments_archivedBy_and_move_project_work_end_to_end()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "fgowner");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        var p1 = await TestApi.CreateProjectAsync(owner, ws, "Project Alpha");
        var p2 = await TestApi.CreateProjectAsync(owner, ws, "Project Beta");

        // Milestones + task linking + progress
        var ms = (await owner.PostAsync($"/api/v1/projects/{p1}/milestones", new
        {
            title = "Beta Launch",
            dueDate = "2027-02-01",
            shareWithClient = true
        })).Expect(HttpStatusCode.Created);
        var msId = ms.Id;

        var label = (await owner.PostAsync($"/api/v1/projects/{p1}/labels", new { name = "UI", color = "#3B82F6" })).Expect(HttpStatusCode.Created);
        var task = await TestApi.CreateTaskAsync(owner, p1, "Build hero", new { milestoneId = msId, labelIds = new[] { label.Id } });

        var detail = (await owner.GetAsync($"/api/v1/tasks/{task}")).Expect(HttpStatusCode.OK);
        Assert.Equal(msId, detail.GuidOf("milestoneId"));
        Assert.Single(detail.Node("labels")!.AsArray());

        (await owner.PatchAsync($"/api/v1/tasks/{task}/status", new { status = "Done" })).Expect(HttpStatusCode.OK);
        var msAfter = (await owner.GetAsync($"/api/v1/projects/{p1}/milestones")).Expect(HttpStatusCode.OK);
        Assert.Equal(100, msAfter.Int("0.progressPercent"));

        // Task template + create from template
        var tpl = (await owner.PostAsync($"/api/v1/workspaces/{ws}/task-templates", new
        {
            name = "Bug Report",
            title = "Investigate issue",
            defaultPriority = "High",
            checklistItems = new[] { "Reproduce", "Fix", "Verify" }
        })).Expect(HttpStatusCode.Created);

        var fromTpl = (await owner.PostAsync($"/api/v1/projects/{p1}/tasks/from-template/{tpl.Id}", new { })).Expect(HttpStatusCode.Created);
        Assert.Equal(3, fromTpl.Node("checklist")!.AsArray().Count);

        // Threaded comment reply + comment attachment
        var rootComment = (await owner.PostAsync($"/api/v1/tasks/{task}/comments", new { body = "Root comment" })).Expect(HttpStatusCode.Created);
        var reply = (await owner.PostAsync($"/api/v1/tasks/{task}/comments", new { body = "Reply", parentCommentId = rootComment.Id })).Expect(HttpStatusCode.Created);
        Assert.Equal(rootComment.Id, reply.GuidOf("parentCommentId"));

        var att = (await owner.UploadAsync($"/api/v1/comments/{rootComment.Id}/attachments", "note.txt", Encoding.UTF8.GetBytes("hello"))).Expect(HttpStatusCode.Created);
        var comments = (await owner.GetAsync($"/api/v1/tasks/{task}/comments")).Expect(HttpStatusCode.OK);
        Assert.Single(comments.Node("items.0.attachments")!.AsArray());
        Assert.Equal(att.Id, comments.GuidOf("items.0.attachments.0.id"));

        // ArchivedBy populated on archive
        var archived = (await owner.PostAsync($"/api/v1/tasks/{task}/archive")).Expect(HttpStatusCode.OK);
        Assert.Equal(owner.Id, archived.GuidOf("archivedBy.id"));
        (await owner.PostAsync($"/api/v1/tasks/{task}/restore")).Expect(HttpStatusCode.OK);

        // Move task to another project in the same workspace
        var moved = (await owner.PostAsync($"/api/v1/tasks/{task}/move-project", new { targetProjectId = p2 })).Expect(HttpStatusCode.OK);
        Assert.Equal(p2, moved.GuidOf("projectId"));
        Assert.Null(moved.Node("milestoneId"));
    }

    [Fact]
    public async Task Kanban_wip_enforcement_column_colors_timer_switch_and_dashboard_comparison()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "kwowner");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        var p1 = await TestApi.CreateProjectAsync(owner, ws, "Board Project");
        var p2 = await TestApi.CreateProjectAsync(owner, ws, "Other Project");

        var cols = (await owner.GetAsync($"/api/v1/projects/{p1}/kanban/columns")).Expect(HttpStatusCode.OK).Data!.AsArray();
        var todoCol = Guid.Parse(cols[0]!["id"]!.ToString());
        var progCol = Guid.Parse(cols[1]!["id"]!.ToString());

        (await owner.PatchAsync($"/api/v1/kanban/columns/{progCol}", new { wipLimit = 1, enforceWipLimit = true, color = "#F59E0B" })).Expect(HttpStatusCode.OK);
        var t1 = await TestApi.CreateTaskAsync(owner, p1, "Card 1", new { columnId = todoCol });
        var t2 = await TestApi.CreateTaskAsync(owner, p1, "Card 2", new { columnId = todoCol });

        (await owner.PatchAsync($"/api/v1/tasks/{t1}/position", new { columnId = progCol, position = 0 })).Expect(HttpStatusCode.OK);
        var over = await owner.PatchAsync($"/api/v1/tasks/{t2}/position", new { columnId = progCol, position = 0 });
        over.Expect(HttpStatusCode.UnprocessableEntity);
        Assert.Equal("wip_limit_exceeded", over.Code);

        // Running timer project switch
        (await owner.PostAsync("/api/v1/timers/start", new { projectId = p1, description = "Working" })).Expect(HttpStatusCode.OK);
        var switched = (await owner.PatchAsync("/api/v1/timers/active", new { projectId = p2, clearTask = true })).Expect(HttpStatusCode.OK);
        Assert.Equal(p2, switched.GuidOf("projectId"));
        (await owner.DeleteAsync("/api/v1/timers/active")).Expect(HttpStatusCode.NoContent);

        // Dashboard comparison present
        var dash = (await owner.GetAsync($"/api/v1/dashboard/overview?workspaceId={ws}")).Expect(HttpStatusCode.OK);
        Assert.NotNull(dash.Node("comparison"));
    }

    [Fact]
    public async Task Deliverable_comments_change_request_priority_portal_milestones_activity_and_expiry()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "pdowner");
        var clientUser = await TestApi.SignedInUserAsync(factory, "pdclient");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        var proj = await TestApi.CreateProjectAsync(owner, ws, "Client Proj");

        var sharedMs = (await owner.PostAsync($"/api/v1/projects/{proj}/milestones", new { title = "Phase 1", shareWithClient = true })).Expect(HttpStatusCode.Created);
        var privateMs = (await owner.PostAsync($"/api/v1/projects/{proj}/milestones", new { title = "Internal QA", shareWithClient = false })).Expect(HttpStatusCode.Created);

        var client = (await owner.PostAsync("/api/v1/clients", new { workspaceId = ws, displayName = "Acme", contactEmail = clientUser.Email })).Expect(HttpStatusCode.Created);
        (await owner.PostAsync($"/api/v1/clients/{client.Id}/projects/{proj}/access")).Expect(HttpStatusCode.Created);
        (await owner.PostAsync($"/api/v1/clients/{client.Id}/invitations", new { email = clientUser.Email, expiryDays = 14 })).Expect(HttpStatusCode.Created);
        var invToken = TestApi.LinkQuery(factory, clientUser.Email, "client-invitation")["token"]!;
        (await clientUser.PostAsync($"/api/v1/client-invitations/{invToken}/accept")).Expect(HttpStatusCode.OK);

        var deliv = (await owner.PostAsync($"/api/v1/projects/{proj}/deliverables", new { title = "Logo Pack" })).Expect(HttpStatusCode.Created);
        var v1 = (await owner.UploadAsync($"/api/v1/deliverables/{deliv.Id}/versions", "logo.txt", Encoding.UTF8.GetBytes("v1"))).Expect(HttpStatusCode.Created);
        (await owner.PostAsync($"/api/v1/deliverables/{deliv.Id}/publish", new { versionId = v1.Id })).Expect(HttpStatusCode.OK);

        // Deliverable plain comments (internal vs external)
        (await owner.PostAsync($"/api/v1/deliverables/{deliv.Id}/comments", new { body = "Secret internal note", isInternal = true })).Expect(HttpStatusCode.Created);
        (await clientUser.PostAsync($"/api/v1/deliverables/{deliv.Id}/comments", new { body = "Looks great!", isInternal = true })).Expect(HttpStatusCode.Created);

        var clientComments = (await clientUser.GetAsync($"/api/v1/deliverables/{deliv.Id}/comments")).Expect(HttpStatusCode.OK).Data!.AsArray();
        Assert.Single(clientComments);
        Assert.Equal("Looks great!", clientComments[0]!["body"]!.ToString());

        // Change request title & priority
        var cr = (await clientUser.PostAsync($"/api/v1/deliverables/{deliv.Id}/change-requests", new
        {
            title = "Resize header",
            priority = "Urgent",
            description = "Please increase logo contrast on mobile.",
            versionId = v1.Id
        })).Expect(HttpStatusCode.Created);
        Assert.Equal("Resize header", cr.Str("title"));
        Assert.Equal("Urgent", cr.Str("priority"));

        // Portal milestones (shared only) and portal activity feed
        var portalMs = (await clientUser.GetAsync($"/api/v1/client-portal/projects/{proj}/milestones")).Expect(HttpStatusCode.OK).Data!.AsArray();
        Assert.Single(portalMs);
        Assert.Equal(sharedMs.Id, Guid.Parse(portalMs[0]!["id"]!.ToString()));
        Assert.NotEqual(privateMs.Id, Guid.Parse(portalMs[0]!["id"]!.ToString()));

        var portalActivity = (await clientUser.GetAsync($"/api/v1/client-portal/activity?projectId={proj}")).Expect(HttpStatusCode.OK);
        Assert.NotEmpty(portalActivity.Node("items")!.AsArray());
    }
}
