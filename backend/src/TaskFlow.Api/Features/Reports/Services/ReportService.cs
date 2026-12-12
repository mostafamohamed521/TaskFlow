using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;

namespace TaskFlow.Api.Features.Reports;

/// <summary>
/// All aggregation happens in SQL (GROUP BY / COUNT / SUM) over permission-filtered queries. Counts are per task
/// (never multiplied by assignee joins); per-member figures are per member and must not be summed into totals.
/// </summary>
public sealed class ReportService(TaskFlowDbContext db, ICurrentUser currentUser, IAccessService access, TimeProvider clock) : IReportService
{
    private sealed record Ctx(Guid WorkspaceId, DateOnly From, DateOnly To, DateTime FromUtc, DateTime ToUtcExclusive, ReportScope Scope,
        Guid? UserFilter, IQueryable<Project> Projects);

    private async Task<Ctx> ResolveAsync(ReportQuery q, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var ws = await access.RequireWorkspaceAsync(q.WorkspaceId!.Value, WorkspaceAction.View, ct);
        var team = ws.Can(WorkspaceAction.ViewTeamReports);
        if (q.UserId is { } u && u != me && !team) throw new ForbiddenException("Only workspace owners and admins can report on other members.");

        var to = q.To ?? DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var from = q.From ?? to.AddDays(-29);
        var projects = access.VisibleProjects(me).Where(p => p.WorkspaceId == ws.WorkspaceId);
        if (q.ProjectId is { } pid)
        {
            await access.RequireProjectAsync(pid, ProjectPermission.View, ct);
            projects = projects.Where(p => p.Id == pid);
        }
        var userFilter = team ? q.UserId : me;
        return new Ctx(ws.WorkspaceId, from, to, from.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc), to.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
            team ? ReportScope.Team : ReportScope.Self, userFilter, projects);
    }

    private IQueryable<TimeEntry> Entries(Ctx c)
    {
        var q = db.TimeEntries.AsNoTracking()
            .Where(e => c.Projects.Any(p => p.Id == e.ProjectId) && e.StartedAt >= c.FromUtc && e.StartedAt < c.ToUtcExclusive);
        if (c.UserFilter is { } u) q = q.Where(e => e.UserId == u);
        return q;
    }

    private IQueryable<TaskItem> Tasks(Ctx c)
    {
        var q = db.Tasks.AsNoTracking().Where(t => !t.IsArchived && c.Projects.Any(p => p.Id == t.ProjectId));
        if (c.Scope == ReportScope.Self || c.UserFilter is not null)
        {
            // Self scope / member filter: tasks assigned to that user. EXISTS (no join) => no duplicate counting.
            var u = c.UserFilter!.Value;
            q = q.Where(t => t.Assignees.Any(a => a.UserId == u));
        }
        return q;
    }

    public async Task<DashboardReportDto> DashboardAsync(ReportQuery query, CancellationToken ct)
    {
        var c = await ResolveAsync(query, ct);
        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);

        var projectStatus = await c.Projects.Where(p => !p.IsArchived).GroupBy(p => p.Status).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var tasks = Tasks(c);
        var taskStatus = await tasks.GroupBy(t => t.Status).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var taskPriority = await tasks.Where(t => t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled)
            .GroupBy(t => t.Priority).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var overdue = await tasks.CountAsync(t => t.DueDate != null && t.DueDate < today && t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled, ct);
        var completedPerDay = await tasks.Where(t => t.CompletedAt != null && t.CompletedAt >= c.FromUtc && t.CompletedAt < c.ToUtcExclusive)
            .GroupBy(t => t.CompletedAt!.Value.Date).Select(g => new { Day = g.Key, Count = g.Count() }).ToListAsync(ct);

        var entries = Entries(c);
        var tracked = await entries.SumAsync(e => (long?)e.DurationSeconds, ct) ?? 0;
        var billable = await entries.Where(e => e.IsBillable).SumAsync(e => (long?)e.DurationSeconds, ct) ?? 0;
        var byProject = await entries.GroupBy(e => new { e.ProjectId, e.Project!.Name })
            .Select(g => new { g.Key.Name, Seconds = g.Sum(e => e.DurationSeconds) })
            .OrderByDescending(x => x.Seconds).Take(10).ToListAsync(ct);

        var total = taskStatus.Sum(s => s.Count);
        var completed = taskStatus.Where(s => s.Key == TaskItemStatus.Done).Sum(s => s.Count);
        var cancelled = taskStatus.Where(s => s.Key == TaskItemStatus.Cancelled).Sum(s => s.Count);

        return new DashboardReportDto(new ReportRangeDto(c.From, c.To, c.Scope),
            projectStatus.Sum(p => p.Count), projectStatus.Where(p => p.Key == ProjectStatus.Active).Sum(p => p.Count),
            total, completed, overdue, ProgressCalculator.Percent(completed, total - cancelled), tracked, billable,
            EnumChart("Projects", projectStatus.ToDictionary(x => x.Key, x => x.Count)),
            EnumChart("Tasks", taskStatus.ToDictionary(x => x.Key, x => x.Count)),
            EnumChart("Open tasks", taskPriority.ToDictionary(x => x.Key, x => x.Count)),
            DailyChart(c.From, c.To, [("Completed", completedPerDay.ToDictionary(x => DateOnly.FromDateTime(x.Day), x => (double)x.Count))]),
            new ChartDto(byProject.Select(p => p.Name).ToList(), [new ChartSeriesDto("Hours", byProject.Select(p => Hours(p.Seconds)).ToList())]));
    }

    public async Task<ProjectReportDto> ProjectsAsync(ProjectReportQuery query, CancellationToken ct)
    {
        var c = await ResolveAsync(query, ct);
        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var projects = c.Projects.AsNoTracking();
        if (!query.IncludeArchived) projects = projects.Where(p => !p.IsArchived);
        if (query.Status is { } st) projects = projects.Where(p => p.Status == st);
        var userFilter = c.UserFilter;

        var page = await projects.OrderBy(p => p.Name).ThenBy(p => p.Id)
            .Select(p => new
            {
                p.Id, p.Name, p.Status, p.IsArchived, p.DueDate,
                Total = db.Tasks.Count(t => t.ProjectId == p.Id && !t.IsArchived && t.Status != TaskItemStatus.Cancelled),
                Done = db.Tasks.Count(t => t.ProjectId == p.Id && !t.IsArchived && t.Status == TaskItemStatus.Done),
                Overdue = db.Tasks.Count(t => t.ProjectId == p.Id && !t.IsArchived && t.DueDate != null && t.DueDate < today &&
                                              t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled),
                CompletedInRange = db.Tasks.Count(t => t.ProjectId == p.Id && t.CompletedAt != null && t.CompletedAt >= c.FromUtc && t.CompletedAt < c.ToUtcExclusive),
                Tracked = db.TimeEntries.Where(e => e.ProjectId == p.Id && e.StartedAt >= c.FromUtc && e.StartedAt < c.ToUtcExclusive &&
                                                    (userFilter == null || e.UserId == userFilter)).Sum(e => (long?)e.DurationSeconds) ?? 0,
                Members = p.Members.Count
            })
            .ToPagedResultAsync(query.Page, query.PageSize, ct);

        return new ProjectReportDto(new ReportRangeDto(c.From, c.To, c.Scope), page.Map(p => new ProjectReportRowDto(
            p.Id, p.Name, p.Status, p.IsArchived, p.DueDate, p.Total, p.Done, p.Overdue, ProgressCalculator.Percent(p.Done, p.Total),
            p.CompletedInRange, p.Tracked, p.Members)));
    }

    public async Task<ProductivityReportDto> ProductivityAsync(ReportQuery query, CancellationToken ct)
    {
        var c = await ResolveAsync(query, ct);
        var tasks = Tasks(c);
        var completed = tasks.Where(t => t.CompletedAt != null && t.CompletedAt >= c.FromUtc && t.CompletedAt < c.ToUtcExclusive);
        var created = tasks.Where(t => t.CreatedAt >= c.FromUtc && t.CreatedAt < c.ToUtcExclusive);

        var completedPerDay = await completed.GroupBy(t => t.CompletedAt!.Value.Date).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var createdPerDay = await created.GroupBy(t => t.CreatedAt.Date).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var cycle = await completed.Select(t => new { t.CreatedAt, t.CompletedAt }).Take(5000).ToListAsync(ct);
        var avgCycle = cycle.Count == 0 ? 0 : Math.Round(cycle.Average(x => (x.CompletedAt!.Value - x.CreatedAt).TotalDays), 2);

        // Per-member figures (team scope: every workspace member; self scope: only the caller).
        var memberIds = c.Scope == ReportScope.Team && c.UserFilter is null
            ? await db.WorkspaceMembers.Where(m => m.WorkspaceId == c.WorkspaceId).Select(m => m.UserId).ToListAsync(ct)
            : [c.UserFilter ?? currentUser.UserId];

        var visibleTasks = db.Tasks.AsNoTracking().Where(t => !t.IsArchived && c.Projects.Any(p => p.Id == t.ProjectId));
        var completedByMember = await db.TaskAssignees.AsNoTracking()
            .Where(a => memberIds.Contains(a.UserId) && visibleTasks.Any(t => t.Id == a.TaskId && t.CompletedAt != null && t.CompletedAt >= c.FromUtc && t.CompletedAt < c.ToUtcExclusive))
            .GroupBy(a => a.UserId).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var openByMember = await db.TaskAssignees.AsNoTracking()
            .Where(a => memberIds.Contains(a.UserId) && visibleTasks.Any(t => t.Id == a.TaskId && t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled))
            .GroupBy(a => a.UserId).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var timeByMember = await db.TimeEntries.AsNoTracking()
            .Where(e => memberIds.Contains(e.UserId) && c.Projects.Any(p => p.Id == e.ProjectId) && e.StartedAt >= c.FromUtc && e.StartedAt < c.ToUtcExclusive)
            .GroupBy(e => e.UserId).Select(g => new { g.Key, Seconds = g.Sum(e => e.DurationSeconds) }).ToListAsync(ct);
        var names = await db.Users.Where(u => memberIds.Contains(u.Id)).Select(u => new { u.Id, u.FullName }).ToListAsync(ct);

        var members = names.Select(n => new MemberProductivityDto(n.Id, n.FullName,
                completedByMember.FirstOrDefault(x => x.Key == n.Id)?.Count ?? 0,
                openByMember.FirstOrDefault(x => x.Key == n.Id)?.Count ?? 0,
                timeByMember.FirstOrDefault(x => x.Key == n.Id)?.Seconds ?? 0))
            .OrderByDescending(m => m.TasksCompleted).ThenBy(m => m.FullName).ToList();

        return new ProductivityReportDto(new ReportRangeDto(c.From, c.To, c.Scope),
            completedPerDay.Sum(x => x.Count), createdPerDay.Sum(x => x.Count), avgCycle,
            DailyChart(c.From, c.To,
            [
                ("Completed", completedPerDay.ToDictionary(x => DateOnly.FromDateTime(x.Key), x => (double)x.Count)),
                ("Created", createdPerDay.ToDictionary(x => DateOnly.FromDateTime(x.Key), x => (double)x.Count))
            ]),
            members);
    }

    public async Task<TimeReportDto> TimeAsync(TimeReportQuery query, CancellationToken ct)
    {
        var c = await ResolveAsync(query, ct);
        var entries = Entries(c);
        if (query.IsBillable is { } b) entries = entries.Where(e => e.IsBillable == b);
        var groupBy = (query.GroupBy ?? "project").ToLowerInvariant();

        List<TimeReportRowDto> rows = groupBy switch
        {
            "user" => (await entries.GroupBy(e => new { e.UserId, e.User!.FullName })
                    .Select(g => new { g.Key.UserId, g.Key.FullName, T = g.Sum(e => e.DurationSeconds), B = g.Sum(e => e.IsBillable ? e.DurationSeconds : 0), N = g.Count() })
                    .ToListAsync(ct))
                .Select(x => new TimeReportRowDto(x.UserId.ToString(), x.FullName, x.T, x.B, x.N)).ToList(),
            "task" => (await entries.GroupBy(e => new { e.TaskId, Title = e.Task != null ? e.Task.Title : null })
                    .Select(g => new { g.Key.TaskId, g.Key.Title, T = g.Sum(e => e.DurationSeconds), B = g.Sum(e => e.IsBillable ? e.DurationSeconds : 0), N = g.Count() })
                    .ToListAsync(ct))
                .Select(x => new TimeReportRowDto(x.TaskId?.ToString() ?? "none", x.Title ?? "(no task)", x.T, x.B, x.N)).ToList(),
            "day" => (await entries.GroupBy(e => e.StartedAt.Date)
                    .Select(g => new { Day = g.Key, T = g.Sum(e => e.DurationSeconds), B = g.Sum(e => e.IsBillable ? e.DurationSeconds : 0), N = g.Count() })
                    .ToListAsync(ct))
                .Select(x => new TimeReportRowDto(DateOnly.FromDateTime(x.Day).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    DateOnly.FromDateTime(x.Day).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), x.T, x.B, x.N)).ToList(),
            _ => (await entries.GroupBy(e => new { e.ProjectId, e.Project!.Name })
                    .Select(g => new { g.Key.ProjectId, g.Key.Name, T = g.Sum(e => e.DurationSeconds), B = g.Sum(e => e.IsBillable ? e.DurationSeconds : 0), N = g.Count() })
                    .ToListAsync(ct))
                .Select(x => new TimeReportRowDto(x.ProjectId.ToString(), x.Name, x.T, x.B, x.N)).ToList()
        };

        ChartDto chart;
        if (groupBy == "day")
        {
            var map = rows.ToDictionary(r => DateOnly.ParseExact(r.Key, "yyyy-MM-dd", CultureInfo.InvariantCulture), r => Hours(r.TotalSeconds));
            chart = DailyChart(c.From, c.To, [("Hours", map)]);
            rows = rows.OrderBy(r => r.Key, StringComparer.Ordinal).ToList();
        }
        else
        {
            rows = rows.OrderByDescending(r => r.TotalSeconds).ThenBy(r => r.Label).ToList();
            chart = new ChartDto(rows.Select(r => r.Label).ToList(),
                [new ChartSeriesDto("Hours", rows.Select(r => Hours(r.TotalSeconds)).ToList()),
                 new ChartSeriesDto("Billable hours", rows.Select(r => Hours(r.BillableSeconds)).ToList())]);
        }

        return new TimeReportDto(new ReportRangeDto(c.From, c.To, c.Scope), groupBy,
            rows.Sum(r => r.TotalSeconds), rows.Sum(r => r.BillableSeconds), chart, rows);
    }

    public async Task<string> TimeCsvAsync(TimeReportQuery query, CancellationToken ct)
    {
        var c = await ResolveAsync(query, ct);
        var entries = Entries(c);
        if (query.IsBillable is { } b) entries = entries.Where(e => e.IsBillable == b);
        var rows = await entries.OrderBy(e => e.StartedAt).ThenBy(e => e.Id).Take(50_000)
            .Select(e => new { e.StartedAt, e.EndedAt, e.DurationSeconds, e.User!.FullName, Project = e.Project!.Name, Task = e.Task != null ? e.Task.Title : "", e.Description, e.IsBillable })
            .ToListAsync(ct);
        var sb = new StringBuilder();
        sb.AppendLine("startedAtUtc,endedAtUtc,durationSeconds,hours,member,project,task,description,billable");
        foreach (var r in rows)
        {
            sb.Append(r.StartedAt.ToString("O", CultureInfo.InvariantCulture)).Append(',')
              .Append(r.EndedAt.ToString("O", CultureInfo.InvariantCulture)).Append(',')
              .Append(r.DurationSeconds.ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(Hours(r.DurationSeconds).ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(Csv(r.FullName)).Append(',').Append(Csv(r.Project)).Append(',').Append(Csv(r.Task)).Append(',')
              .Append(Csv(r.Description)).Append(',').Append(r.IsBillable ? "true" : "false").AppendLine();
        }
        return sb.ToString();
    }

    /// <summary>RFC 4180 quoting plus spreadsheet formula-injection neutralisation.</summary>
    internal static string Csv(string? value)
    {
        var v = value ?? "";
        if (v.Length > 0 && v[0] is '=' or '+' or '-' or '@' or '\t' or '\r') v = "'" + v;
        return v.IndexOfAny([',', '"', '\n', '\r']) >= 0 ? "\"" + v.Replace("\"", "\"\"") + "\"" : v;
    }

    internal static double Hours(long seconds) => Math.Round(seconds / 3600.0, 2);

    private static ChartDto EnumChart<TEnum>(string seriesName, IReadOnlyDictionary<TEnum, int> counts) where TEnum : struct, Enum
    {
        var keys = Enum.GetValues<TEnum>();
        return new ChartDto(keys.Select(k => k.ToString()).ToList(),
            [new ChartSeriesDto(seriesName, keys.Select(k => counts.TryGetValue(k, out var v) ? (double)v : 0).ToList())]);
    }

    internal static ChartDto DailyChart(DateOnly from, DateOnly to, IReadOnlyList<(string Name, Dictionary<DateOnly, double> Values)> series)
    {
        var days = new List<DateOnly>();
        for (var d = from; d <= to; d = d.AddDays(1)) days.Add(d);
        return new ChartDto(days.Select(d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)).ToList(),
            series.Select(s => new ChartSeriesDto(s.Name, days.Select(d => s.Values.TryGetValue(d, out var v) ? v : 0).ToList())).ToList());
    }
}
