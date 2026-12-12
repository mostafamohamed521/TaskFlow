using System.Globalization;
using System.Net;
using System.Text;
using Microsoft.EntityFrameworkCore;
using TaskFlow.IntegrationTests.Infrastructure;

namespace TaskFlow.IntegrationTests;

public class TimeAndReportTests(TaskFlowApiFactory factory) : IClassFixture<TaskFlowApiFactory>
{
    private static string Iso(DateTime d) => d.ToString("yyyy-MM-ddTHH:mm:ssZ", CultureInfo.InvariantCulture);
    private static string Day(DateTime d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private async Task<(TestUser Owner, TestUser Member, Guid Ws, Guid Project)> SetupAsync()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "towner");
        var member = await TestApi.SignedInUserAsync(factory, "tmember");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        await TestApi.AddMemberAsync(factory, owner, ws, member, "Member");
        var project = await TestApi.CreateProjectAsync(owner, ws, "Timed", memberIds: [member.Id]);
        return (owner, member, ws, project);
    }

    [Fact]
    public async Task Timer_lifecycle_creates_one_entry_and_repeated_stop_conflicts()
    {
        var (_, member, _, project) = await SetupAsync();
        var task = await TestApi.CreateTaskAsync(member, project, "Timed task");

        Assert.Null((await member.GetAsync("/api/v1/timers/active")).Expect(HttpStatusCode.OK).Node("active"));
        var started = (await member.PostAsync("/api/v1/timers/start", new { projectId = project, taskId = task, description = "focus", isBillable = true }))
            .Expect(HttpStatusCode.OK);
        Assert.Equal("Running", started.Str("status"));

        // Survives a "page reload" (new GET) and is server-side state.
        Assert.Equal("Running", (await member.GetAsync("/api/v1/timers/active")).Str("active.status"));
        Assert.Equal("timer_already_running", (await member.PostAsync("/api/v1/timers/start", new { projectId = project })).Expect(HttpStatusCode.Conflict).Code);

        (await member.PostAsync("/api/v1/timers/pause")).Expect(HttpStatusCode.OK);
        Assert.Equal("timer_already_paused", (await member.PostAsync("/api/v1/timers/pause")).Expect(HttpStatusCode.Conflict).Code);
        (await member.PostAsync("/api/v1/timers/resume")).Expect(HttpStatusCode.OK);

        var stopped = (await member.PostAsync("/api/v1/timers/stop")).Expect(HttpStatusCode.OK);
        Assert.True(stopped.Long("entry.durationSeconds") >= 0);
        Assert.Equal("Timer", stopped.Str("entry.source"));
        Assert.Equal(task, stopped.GuidOf("entry.taskId"));
        Assert.EndsWith("Z", stopped.Node("entry.startedAt")!.ToJsonString().Trim('"'));

        Assert.Equal("no_active_timer", (await member.PostAsync("/api/v1/timers/stop")).Expect(HttpStatusCode.Conflict).Code);
        Assert.Equal(1, await factory.WithDbAsync(db => db.TimeEntries.CountAsync(e => e.UserId == member.Id)));
    }

    [Fact]
    public async Task Concurrent_timer_starts_leave_exactly_one_active_timer()
    {
        var (_, member, _, project) = await SetupAsync();
        var results = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => member.PostAsync("/api/v1/timers/start", new { projectId = project })));
        Assert.Single(results, r => r.Status == HttpStatusCode.OK);
        Assert.All(results.Where(r => r.Status != HttpStatusCode.OK), r => Assert.Equal(HttpStatusCode.Conflict, r.Status));
        Assert.Equal(1, await factory.WithDbAsync(db => db.TimerStates.CountAsync(t => t.UserId == member.Id)));
    }

    [Fact]
    public async Task Manual_entries_are_validated_authorized_and_non_overlapping()
    {
        var (owner, member, ws, project) = await SetupAsync();
        var outsider = await TestApi.SignedInUserAsync(factory, "toutsider");
        var start = DateTime.UtcNow.Date.AddDays(-1).AddHours(9);

        (await outsider.PostAsync("/api/v1/time-entries", new { projectId = project, startedAt = Iso(start), endedAt = Iso(start.AddHours(1)) }))
            .Expect(HttpStatusCode.NotFound);
        (await member.PostAsync("/api/v1/time-entries", new { projectId = project, startedAt = Iso(start), endedAt = Iso(start.AddHours(-1)) }))
            .Expect(HttpStatusCode.BadRequest);

        var entry = (await member.PostAsync("/api/v1/time-entries", new { projectId = project, startedAt = Iso(start), endedAt = Iso(start.AddMinutes(90)), isBillable = true }))
            .Expect(HttpStatusCode.Created);
        Assert.Equal(5400, entry.Long("durationSeconds"));
        Assert.Equal("time_entry_overlap", (await member.PostAsync("/api/v1/time-entries", new { projectId = project, startedAt = Iso(start.AddMinutes(30)), endedAt = Iso(start.AddHours(2)) }))
            .Expect(HttpStatusCode.Conflict).Code);

        // Other people's entries cannot be edited (owner can read them, but not modify).
        (await owner.GetAsync($"/api/v1/time-entries/{entry.Id}")).Expect(HttpStatusCode.OK);
        (await owner.PatchAsync($"/api/v1/time-entries/{entry.Id}", new { description = "edited by owner" })).Expect(HttpStatusCode.Forbidden);
        (await outsider.GetAsync($"/api/v1/time-entries/{entry.Id}")).Expect(HttpStatusCode.NotFound);
        (await member.PatchAsync($"/api/v1/time-entries/{entry.Id}", new { endedAt = Iso(start.AddMinutes(60)) })).Expect(HttpStatusCode.OK);
        Assert.Equal(3600, (await member.GetAsync($"/api/v1/time-entries/{entry.Id}")).Long("durationSeconds"));

        // Team listing requires owner/admin.
        (await member.GetAsync($"/api/v1/time-entries?workspaceId={ws}&allUsers=true")).Expect(HttpStatusCode.Forbidden);
        Assert.Equal(1, (await owner.GetAsync($"/api/v1/time-entries?workspaceId={ws}&allUsers=true")).Int("totalCount"));
    }

    [Fact]
    public async Task Timesheet_buckets_by_day_and_protects_other_members()
    {
        var (owner, member, ws, project) = await SetupAsync();
        var day = DateTime.UtcNow.Date.AddDays(-2);
        await member.PostAsync("/api/v1/time-entries", new { projectId = project, startedAt = Iso(day.AddHours(8)), endedAt = Iso(day.AddHours(10)), isBillable = true });
        await member.PostAsync("/api/v1/time-entries", new { projectId = project, startedAt = Iso(day.AddDays(1).AddHours(8)), endedAt = Iso(day.AddDays(1).AddHours(9)) });

        var sheet = (await member.GetAsync($"/api/v1/timesheets?from={Day(day)}&to={Day(day.AddDays(6))}")).Expect(HttpStatusCode.OK);
        Assert.Equal(3 * 3600, sheet.Long("totalSeconds"));
        Assert.Equal(2 * 3600, sheet.Long("billableSeconds"));
        Assert.Equal(7, sheet.Node("days")!.AsArray().Count);
        Assert.Equal(7200, sheet.Long("days.0.totalSeconds"));

        (await member.GetAsync($"/api/v1/timesheets?from={Day(day)}&to={Day(day)}&userId={owner.Id}&workspaceId={ws}")).Expect(HttpStatusCode.Forbidden);
        Assert.Equal(3 * 3600, (await owner.GetAsync($"/api/v1/timesheets?from={Day(day)}&to={Day(day.AddDays(6))}&userId={member.Id}&workspaceId={ws}")).Long("totalSeconds"));
    }

    [Fact]
    public async Task Reports_count_tasks_once_and_respect_date_boundaries()
    {
        var (owner, member, ws, project) = await SetupAsync();
        var task = await TestApi.CreateTaskAsync(owner, project, "Shared");
        await owner.PostAsync($"/api/v1/tasks/{task}/assignees", new { userId = owner.Id });
        await owner.PostAsync($"/api/v1/tasks/{task}/assignees", new { userId = member.Id });
        await owner.PatchAsync($"/api/v1/tasks/{task}/status", new { status = "Done" });

        var today = DateTime.UtcNow.Date;
        var dash = (await owner.GetAsync($"/api/v1/reports/dashboard?workspaceId={ws}&from={Day(today.AddDays(-6))}&to={Day(today)}")).Expect(HttpStatusCode.OK);
        Assert.Equal("Team", dash.Str("range.scope"));
        Assert.Equal(1, dash.Int("totalTasks"));        // two assignees, still one task
        Assert.Equal(1, dash.Int("completedTasks"));
        Assert.Equal(7, dash.Node("completedPerDay.labels")!.AsArray().Count);
        Assert.Equal(1d, dash.Node("completedPerDay.series.0.data")!.AsArray().Sum(n => n!.GetValue<double>()));

        // Entry starting on the last day of the range is included; one starting the next day is not.
        await member.PostAsync("/api/v1/time-entries", new { projectId = project, startedAt = Iso(today.AddDays(-1).AddHours(23)), endedAt = Iso(today.AddDays(-1).AddHours(23).AddMinutes(30)) });
        await member.PostAsync("/api/v1/time-entries", new { projectId = project, startedAt = Iso(today.AddHours(0).AddMinutes(10)), endedAt = Iso(today.AddMinutes(40)) });
        var time = (await owner.GetAsync($"/api/v1/reports/time?workspaceId={ws}&from={Day(today.AddDays(-1))}&to={Day(today.AddDays(-1))}&groupBy=user")).Expect(HttpStatusCode.OK);
        Assert.Equal(1800, time.Long("totalSeconds"));

        // Members only see their own scope and cannot report on others.
        var mine = (await member.GetAsync($"/api/v1/reports/productivity?workspaceId={ws}")).Expect(HttpStatusCode.OK);
        Assert.Equal("Self", mine.Str("range.scope"));
        Assert.Single(mine.Node("members")!.AsArray());
        (await member.GetAsync($"/api/v1/reports/productivity?workspaceId={ws}&userId={owner.Id}")).Expect(HttpStatusCode.Forbidden);
        var team = (await owner.GetAsync($"/api/v1/reports/productivity?workspaceId={ws}")).Expect(HttpStatusCode.OK);
        Assert.Equal(2, team.Node("members")!.AsArray().Count);
        Assert.Equal(1, team.Int("tasksCompleted"));
    }

    [Fact]
    public async Task Reports_and_dashboard_only_include_authorized_data()
    {
        var (owner, member, ws, _) = await SetupAsync();
        var secret = await TestApi.CreateProjectAsync(owner, ws, "Secret", "Private");
        await TestApi.CreateTaskAsync(owner, secret, "Hidden");
        var memberDash = (await member.GetAsync("/api/v1/dashboard/overview")).Expect(HttpStatusCode.OK);
        Assert.Equal(0d, memberDash.Node("taskStatusDistribution.series.0.data")!.AsArray().Sum(n => n!.GetValue<double>()));
        var projects = (await member.GetAsync($"/api/v1/reports/projects?workspaceId={ws}")).Expect(HttpStatusCode.OK);
        Assert.DoesNotContain(projects.Node("projects.items")!.AsArray(), p => p!["name"]!.ToString() == "Secret");
        var outsider = await TestApi.SignedInUserAsync(factory, "rout");
        (await outsider.GetAsync($"/api/v1/reports/dashboard?workspaceId={ws}")).Expect(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Csv_export_is_permission_filtered_and_formula_safe()
    {
        var (owner, member, ws, project) = await SetupAsync();
        var start = DateTime.UtcNow.Date.AddDays(-1).AddHours(10);
        await member.PostAsync("/api/v1/time-entries", new { projectId = project, startedAt = Iso(start), endedAt = Iso(start.AddHours(1)), description = "=cmd|' /C calc'!A0" });
        var (status, bytes, type) = await owner.DownloadAsync($"/api/v1/reports/time/export?workspaceId={ws}");
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("text/csv", type);
        var csv = Encoding.UTF8.GetString(bytes);
        Assert.StartsWith("startedAtUtc,", csv.TrimStart('﻿'));
        Assert.Contains("'=cmd", csv);
    }

    [Fact]
    public async Task Calendar_merges_sources_without_duplicates_and_handles_empty_ranges()
    {
        var (owner, _, ws, project) = await SetupAsync();
        var due = DateTime.UtcNow.Date.AddDays(3);
        await TestApi.CreateTaskAsync(owner, project, "Due soon", new { startDate = Day(due.AddDays(-1)), dueDate = Day(due) });
        (await owner.PostAsync("/api/v1/calendar/events", new { workspaceId = ws, title = "Kickoff", startAt = Iso(due.AddHours(10)), endAt = Iso(due.AddHours(11)) }))
            .Expect(HttpStatusCode.Created);

        var items = (await owner.GetAsync($"/api/v1/calendar/events?from={Iso(due.AddDays(-5))}&to={Iso(due.AddDays(5))}")).Expect(HttpStatusCode.OK).Data!.AsArray();
        Assert.Single(items, i => i!["source"]!.ToString() == "TaskDue");
        Assert.Single(items, i => i!["source"]!.ToString() == "Event");
        Assert.Equal(items.Count, items.Select(i => i!["id"]!.ToString()).Distinct().Count());

        var empty = (await owner.GetAsync($"/api/v1/calendar/events?from={Iso(due.AddYears(-3))}&to={Iso(due.AddYears(-3).AddDays(1))}")).Expect(HttpStatusCode.OK);
        Assert.Empty(empty.Data!.AsArray());
        (await owner.GetAsync($"/api/v1/calendar/events?from={Iso(due)}&to={Iso(due.AddDays(-1))}")).Expect(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Gantt_dependencies_reject_cycles_self_links_and_cross_project_links()
    {
        var (owner, _, ws, project) = await SetupAsync();
        var other = await TestApi.CreateProjectAsync(owner, ws, "Other");
        var a = await TestApi.CreateTaskAsync(owner, project, "A", new { startDate = Day(DateTime.UtcNow), dueDate = Day(DateTime.UtcNow.AddDays(2)) });
        var b = await TestApi.CreateTaskAsync(owner, project, "B", new { startDate = Day(DateTime.UtcNow.AddDays(1)), dueDate = Day(DateTime.UtcNow.AddDays(3)) });
        var x = await TestApi.CreateTaskAsync(owner, other, "X");

        (await owner.PostAsync($"/api/v1/tasks/{b}/dependencies", new { dependsOnTaskId = a })).Expect(HttpStatusCode.OK);
        Assert.Equal("dependency_cycle", (await owner.PostAsync($"/api/v1/tasks/{a}/dependencies", new { dependsOnTaskId = b })).Expect(HttpStatusCode.UnprocessableEntity).Code);
        Assert.Equal("dependency_self", (await owner.PostAsync($"/api/v1/tasks/{a}/dependencies", new { dependsOnTaskId = a })).Expect(HttpStatusCode.UnprocessableEntity).Code);
        Assert.Equal("dependency_cross_project", (await owner.PostAsync($"/api/v1/tasks/{a}/dependencies", new { dependsOnTaskId = x })).Expect(HttpStatusCode.UnprocessableEntity).Code);
        (await owner.PostAsync($"/api/v1/tasks/{b}/dependencies", new { dependsOnTaskId = a })).Expect(HttpStatusCode.Conflict);

        var gantt = (await owner.GetAsync($"/api/v1/projects/{project}/gantt")).Expect(HttpStatusCode.OK);
        Assert.Single(gantt.Node("links")!.AsArray());
        Assert.Single(gantt.Node("conflicts")!.AsArray());   // B starts before A ends => reported, not auto-scheduled
    }
}
