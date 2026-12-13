using System.Net;
using System.Text;
using Microsoft.EntityFrameworkCore;
using TaskFlow.IntegrationTests.Infrastructure;

namespace TaskFlow.IntegrationTests;

public class ProjectTaskTests(TaskFlowApiFactory factory) : IClassFixture<TaskFlowApiFactory>
{
    private async Task<(TestUser Owner, TestUser Member, TestUser Viewer, Guid Ws)> SetupAsync()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "powner");
        var member = await TestApi.SignedInUserAsync(factory, "pmember");
        var viewer = await TestApi.SignedInUserAsync(factory, "pviewer");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        await TestApi.AddMemberAsync(factory, owner, ws, member, "Member");
        await TestApi.AddMemberAsync(factory, owner, ws, viewer, "Viewer");
        return (owner, member, viewer, ws);
    }

    [Fact]
    public async Task New_project_gets_default_columns_and_creator_as_manager()
    {
        var (owner, _, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws, "Launch");
        var columns = (await owner.GetAsync($"/api/v1/projects/{project}/kanban/columns")).Expect(HttpStatusCode.OK).Data!.AsArray();
        Assert.Equal(new[] { "To Do", "In Progress", "In Review", "Done" }, columns.Select(c => c!["name"]!.ToString()));
        Assert.True(columns[0]!["isDefault"]!.GetValue<bool>());
        var members = (await owner.GetAsync($"/api/v1/projects/{project}/members")).Data!.AsArray();
        Assert.Equal("Manager", members.Single()!["accessLevel"]!.ToString());
    }

    [Fact]
    public async Task Private_projects_are_invisible_to_non_members_but_visible_to_admins()
    {
        var (owner, member, viewer, ws) = await SetupAsync();
        var secret = await TestApi.CreateProjectAsync(owner, ws, "Secret", "Private");

        (await member.GetAsync($"/api/v1/projects/{secret}")).Expect(HttpStatusCode.NotFound);
        (await viewer.GetAsync($"/api/v1/projects/{secret}/tasks")).Expect(HttpStatusCode.NotFound);
        Assert.Equal(0, (await member.GetAsync($"/api/v1/workspaces/{ws}/projects")).Int("totalCount"));

        (await owner.PostAsync($"/api/v1/projects/{secret}/members", new { userId = member.Id, accessLevel = "Editor" })).Expect(HttpStatusCode.Created);
        (await member.GetAsync($"/api/v1/projects/{secret}")).Expect(HttpStatusCode.OK);
        Assert.Equal(1, (await member.GetAsync($"/api/v1/workspaces/{ws}/projects")).Int("totalCount"));
    }

    [Fact]
    public async Task Workspace_visible_projects_are_read_only_for_non_member_members()
    {
        var (owner, member, viewer, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws);
        (await member.GetAsync($"/api/v1/projects/{project}")).Expect(HttpStatusCode.OK);
        (await member.PostAsync($"/api/v1/projects/{project}/tasks", new { title = "x" })).Expect(HttpStatusCode.Forbidden);
        (await viewer.PatchAsync($"/api/v1/projects/{project}", new { name = "Valid Name" })).Expect(HttpStatusCode.Forbidden);

        var viewerAsEditor = await owner.PostAsync($"/api/v1/projects/{project}/members", new { userId = viewer.Id, accessLevel = "Editor" });
        viewerAsEditor.Expect(HttpStatusCode.UnprocessableEntity);
        Assert.Equal("viewer_cannot_edit", viewerAsEditor.Code);
    }

    [Fact]
    public async Task Project_members_must_belong_to_the_workspace()
    {
        var (owner, _, _, ws) = await SetupAsync();
        var outsider = await TestApi.SignedInUserAsync(factory, "pout");
        var project = await TestApi.CreateProjectAsync(owner, ws);
        var r = await owner.PostAsync($"/api/v1/projects/{project}/members", new { userId = outsider.Id, accessLevel = "Editor" });
        r.Expect(HttpStatusCode.UnprocessableEntity);
        Assert.Equal("not_workspace_member", r.Code);
        (await owner.PostAsync($"/api/v1/workspaces/{ws}/projects", new { name = "Bad", memberIds = new[] { outsider.Id } })).Expect(HttpStatusCode.UnprocessableEntity);
    }

    [Fact]
    public async Task Cross_workspace_reads_and_writes_are_blocked()
    {
        var (owner, _, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws);
        var task = await TestApi.CreateTaskAsync(owner, project, "Internal");
        var other = await TestApi.SignedInUserAsync(factory, "otherws");
        await TestApi.CreateWorkspaceAsync(other, "Other WS");

        (await other.GetAsync($"/api/v1/tasks/{task}")).Expect(HttpStatusCode.NotFound);
        (await other.PatchAsync($"/api/v1/tasks/{task}", new { title = "pwned" })).Expect(HttpStatusCode.NotFound);
        (await other.GetAsync($"/api/v1/projects/{project}/kanban")).Expect(HttpStatusCode.NotFound);
        (await other.PostAsync($"/api/v1/tasks/{task}/comments", new { body = "hi" })).Expect(HttpStatusCode.NotFound);
        Assert.Empty((await other.GetAsync("/api/v1/search?q=Internal")).Data!["hits"]!.AsArray());
    }

    [Fact]
    public async Task Assignment_requires_eligible_users_and_notifies_assignee()
    {
        var (owner, member, viewer, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws, "Assign", memberIds: [member.Id]);
        var task = await TestApi.CreateTaskAsync(owner, project, "Assigned work");

        var bad = await owner.PostAsync($"/api/v1/tasks/{task}/assignees", new { userId = viewer.Id });
        bad.Expect(HttpStatusCode.UnprocessableEntity);
        Assert.Equal("assignee_not_eligible", bad.Code);

        (await owner.PostAsync($"/api/v1/tasks/{task}/assignees", new { userId = member.Id })).Expect(HttpStatusCode.OK);
        (await owner.PostAsync($"/api/v1/tasks/{task}/assignees", new { userId = member.Id })).Expect(HttpStatusCode.Conflict);

        var mine = (await member.GetAsync("/api/v1/tasks/mine")).Expect(HttpStatusCode.OK);
        Assert.Equal(task, mine.GuidOf("items.0.id"));
        var unread = (await member.GetAsync("/api/v1/notifications/unread-count")).Int("unreadCount");
        Assert.True(unread >= 1);
        var list = (await member.GetAsync("/api/v1/notifications?unreadOnly=true")).Data!["items"]!.AsArray();
        Assert.Contains(list, n => n!["type"]!.ToString() == "TaskAssigned" && n["resourceId"]!.ToString() == task.ToString());
    }

    [Fact]
    public async Task Kanban_drag_and_drop_persists_order_and_maps_status()
    {
        var (owner, _, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws);
        var t1 = await TestApi.CreateTaskAsync(owner, project, "T1");
        var t2 = await TestApi.CreateTaskAsync(owner, project, "T2");
        var t3 = await TestApi.CreateTaskAsync(owner, project, "T3");
        var columns = (await owner.GetAsync($"/api/v1/projects/{project}/kanban/columns")).Data!.AsArray();
        var todo = Guid.Parse(columns[0]!["id"]!.ToString());
        var done = Guid.Parse(columns[3]!["id"]!.ToString());

        var moved = (await owner.PatchAsync($"/api/v1/tasks/{t2}/position", new { columnId = done, position = 0 })).Expect(HttpStatusCode.OK);
        Assert.Equal("Done", moved.Str("status"));
        Assert.NotNull(moved.Node("completedAt"));
        (await owner.PatchAsync($"/api/v1/tasks/{t3}/position", new { columnId = todo, position = 0 })).Expect(HttpStatusCode.OK);

        // Reload the board: order survives and positions are contiguous.
        var board = (await owner.GetAsync($"/api/v1/projects/{project}/kanban")).Expect(HttpStatusCode.OK);
        var todoCards = board.Node("columns.0.cards")!.AsArray();
        Assert.Equal(new[] { t3, t1 }, todoCards.Select(c => Guid.Parse(c!["id"]!.ToString())));
        Assert.Equal(new[] { 0, 1 }, todoCards.Select(c => c!["position"]!.GetValue<int>()));
        Assert.Equal(t2, Guid.Parse(board.Node("columns.3.cards.0.id")!.ToString()));

        // Status change moves the card to the mapped column.
        var status = (await owner.PatchAsync($"/api/v1/tasks/{t1}/status", new { status = "InReview" })).Expect(HttpStatusCode.OK);
        Assert.Equal(Guid.Parse(columns[2]!["id"]!.ToString()), status.GuidOf("columnId"));
    }

    [Fact]
    public async Task Atomic_board_reorder_and_stale_board_detection()
    {
        var (owner, _, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws);
        var a = await TestApi.CreateTaskAsync(owner, project, "A");
        var b = await TestApi.CreateTaskAsync(owner, project, "B");
        var columns = (await owner.GetAsync($"/api/v1/projects/{project}/kanban/columns")).Data!.AsArray();
        var todo = Guid.Parse(columns[0]!["id"]!.ToString());
        var progress = Guid.Parse(columns[1]!["id"]!.ToString());

        var saved = (await owner.PostAsync($"/api/v1/projects/{project}/kanban/reorder", new
        {
            columns = new object[] { new { columnId = todo, taskIds = new[] { b } }, new { columnId = progress, taskIds = new[] { a } } }
        })).Expect(HttpStatusCode.OK);
        Assert.Equal(a, Guid.Parse(saved.Node("columns.1.cards.0.id")!.ToString()));
        Assert.Equal("InProgress", saved.Str("columns.1.cards.0.status"));

        var c = await TestApi.CreateTaskAsync(owner, project, "C");   // lands in To Do after B
        var stale = await owner.PostAsync($"/api/v1/projects/{project}/kanban/reorder", new { columns = new object[] { new { columnId = todo, taskIds = new[] { b } } } });
        stale.Expect(HttpStatusCode.Conflict);
        Assert.Equal("stale_board", stale.Code);

        var positions = await factory.WithDbAsync(db => db.Tasks.Where(t => t.ColumnId == todo).OrderBy(t => t.Position).Select(t => t.Id).ToListAsync());
        Assert.Equal(new[] { b, c }, positions);
    }

    [Fact]
    public async Task Checklist_positions_stay_unique_and_contiguous()
    {
        var (owner, _, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws);
        var task = await TestApi.CreateTaskAsync(owner, project);
        var first = (await owner.PostAsync($"/api/v1/tasks/{task}/checklist", new { title = "one" })).Expect(HttpStatusCode.Created).Id;
        await owner.PostAsync($"/api/v1/tasks/{task}/checklist", new { title = "two" });
        await owner.PostAsync($"/api/v1/tasks/{task}/checklist", new { title = "zero", position = 0 });
        await owner.PostAsync($"/api/v1/tasks/{task}/checklist", new { title = "also zero", position = 0 });
        (await owner.PatchAsync($"/api/v1/tasks/{task}/checklist/{first}", new { isCompleted = true })).Expect(HttpStatusCode.OK);
        (await owner.DeleteAsync($"/api/v1/tasks/{task}/checklist/{first}")).Expect(HttpStatusCode.NoContent);

        var items = (await owner.GetAsync($"/api/v1/tasks/{task}/checklist")).Data!.AsArray();
        Assert.Equal(new[] { "also zero", "zero", "two" }, items.Select(i => i!["title"]!.ToString()));
        Assert.Equal(new[] { 0, 1, 2 }, items.Select(i => i!["position"]!.GetValue<int>()));
    }

    [Fact]
    public async Task Only_authors_edit_comments_and_managers_may_delete()
    {
        var (owner, member, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws, memberIds: [member.Id]);
        var task = await TestApi.CreateTaskAsync(owner, project);
        var comment = (await member.PostAsync($"/api/v1/tasks/{task}/comments", new { body = "Member note" })).Expect(HttpStatusCode.Created).Id;
        var ownerComment = (await owner.PostAsync($"/api/v1/tasks/{task}/comments", new { body = "Owner note" })).Expect(HttpStatusCode.Created).Id;

        (await owner.PatchAsync($"/api/v1/comments/{comment}", new { body = "rewritten by owner" })).Expect(HttpStatusCode.Forbidden);
        (await member.PatchAsync($"/api/v1/comments/{comment}", new { body = "Edited by author" })).Expect(HttpStatusCode.OK);
        (await member.DeleteAsync($"/api/v1/comments/{ownerComment}")).Expect(HttpStatusCode.Forbidden);
        (await owner.DeleteAsync($"/api/v1/comments/{comment}")).Expect(HttpStatusCode.NoContent);

        var list = (await owner.GetAsync($"/api/v1/tasks/{task}/comments")).Expect(HttpStatusCode.OK);
        Assert.Equal(1, list.Int("totalCount"));
    }

    [Fact]
    public async Task Attachments_are_validated_and_downloads_are_authorized()
    {
        var (owner, member, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws, "Files", "Private");
        var task = await TestApi.CreateTaskAsync(owner, project);

        var spoof = await owner.UploadAsync($"/api/v1/tasks/{task}/attachments", "evil.png", Encoding.ASCII.GetBytes("<script>alert(1)</script>"));
        spoof.Expect(HttpStatusCode.BadRequest);

        var up = (await owner.UploadAsync($"/api/v1/tasks/{task}/attachments", "../../../etc/brief.txt", Encoding.UTF8.GetBytes("brief"))).Expect(HttpStatusCode.Created);
        Assert.Equal("brief.txt", up.Str("originalName"));
        var url = up.Str("downloadUrl");
        var storageKey = await factory.WithDbAsync(db => db.TaskAttachments.Where(a => a.Id == up.Id).Select(a => a.StorageKey).SingleAsync());
        Assert.DoesNotContain("..", storageKey);

        var ok = await owner.DownloadAsync(url);
        Assert.Equal(HttpStatusCode.OK, ok.Status);
        Assert.Equal("brief", Encoding.UTF8.GetString(ok.Bytes));
        Assert.Equal(HttpStatusCode.NotFound, (await member.DownloadAsync(url)).Status);            // private project
        Assert.Equal(HttpStatusCode.Unauthorized, (await TestApi.Anonymous(factory).DownloadAsync(url)).Status);
    }

    [Fact]
    public async Task Stale_task_update_returns_409()
    {
        var (owner, _, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws);
        var task = await TestApi.CreateTaskAsync(owner, project);
        var rv = (await owner.GetAsync($"/api/v1/tasks/{task}")).Str("rowVersion");
        (await owner.PatchAsync($"/api/v1/tasks/{task}", new { title = "v2", rowVersion = rv })).Expect(HttpStatusCode.OK);
        (await owner.PatchAsync($"/api/v1/tasks/{task}", new { title = "v3", rowVersion = rv })).Expect(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Archived_project_is_read_only_until_restored_and_keeps_tasks()
    {
        var (owner, member, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws, memberIds: [member.Id]);
        var task = await TestApi.CreateTaskAsync(owner, project, "Survivor");
        (await member.PostAsync($"/api/v1/projects/{project}/archive")).Expect(HttpStatusCode.Forbidden);
        (await owner.PostAsync($"/api/v1/projects/{project}/archive")).Expect(HttpStatusCode.OK);

        var blocked = await member.PostAsync($"/api/v1/projects/{project}/tasks", new { title = "nope" });
        blocked.Expect(HttpStatusCode.Conflict);
        Assert.Equal("project_archived", blocked.Code);
        Assert.Equal(1, (await owner.GetAsync($"/api/v1/workspaces/{ws}/projects?archived=true")).Int("totalCount"));
        (await owner.GetAsync($"/api/v1/tasks/{task}")).Expect(HttpStatusCode.OK);

        (await owner.PostAsync($"/api/v1/projects/{project}/restore")).Expect(HttpStatusCode.OK);
        (await member.PostAsync($"/api/v1/projects/{project}/tasks", new { title = "back" })).Expect(HttpStatusCode.Created);
    }

    [Fact]
    public async Task Soft_deleted_tasks_disappear_but_only_creator_or_manager_can_delete()
    {
        var (owner, member, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws, memberIds: [member.Id]);
        var ownersTask = await TestApi.CreateTaskAsync(owner, project, "Owner's");
        var membersTask = await TestApi.CreateTaskAsync(member, project, "Member's");
        (await member.DeleteAsync($"/api/v1/tasks/{ownersTask}")).Expect(HttpStatusCode.Forbidden);
        (await member.DeleteAsync($"/api/v1/tasks/{membersTask}")).Expect(HttpStatusCode.NoContent);
        (await owner.GetAsync($"/api/v1/tasks/{membersTask}")).Expect(HttpStatusCode.NotFound);
        Assert.True(await factory.WithDbAsync(db => db.Tasks.IgnoreQueryFilters().AnyAsync(t => t.Id == membersTask && t.DeletedAt != null)));
    }

    [Fact]
    public async Task Project_overview_metrics_come_from_real_tasks()
    {
        var (owner, _, _, ws) = await SetupAsync();
        var project = await TestApi.CreateProjectAsync(owner, ws);
        var done = await TestApi.CreateTaskAsync(owner, project, "done");
        await TestApi.CreateTaskAsync(owner, project, "open", new { dueDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-2)).ToString("yyyy-MM-dd") });
        await owner.PatchAsync($"/api/v1/tasks/{done}/status", new { status = "Done" });

        var overview = (await owner.GetAsync($"/api/v1/projects/{project}/overview")).Expect(HttpStatusCode.OK);
        Assert.Equal(50, overview.Int("progressPercent"));
        Assert.Equal(2, overview.Int("tasks.total"));
        Assert.Equal(1, overview.Int("tasks.completed"));
        Assert.Equal(1, overview.Int("tasks.overdue"));
    }
}
