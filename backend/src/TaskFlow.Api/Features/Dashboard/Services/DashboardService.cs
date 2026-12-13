using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Reports;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Dashboard;

/// <summary>Personal home dashboard: every figure is computed from data the caller is allowed to see.</summary>
public sealed class DashboardService(TaskFlowDbContext db, ICurrentUser currentUser, IAccessService access, TimeProvider clock) : IDashboardService
{
    public async Task<DashboardOverviewDto> GetOverviewAsync(Guid? workspaceId, CancellationToken ct)
    {
        var me = currentUser.UserId;
        if (workspaceId is { } wsCheck) await access.RequireWorkspaceAsync(wsCheck, WorkspaceAction.View, ct);
        var now = clock.GetUtcNow().UtcDateTime;
        var today = clock.TodayUtc();
        var weekEnd = today.AddDays(7);

        var visible = access.VisibleProjects(me).Where(p => !p.IsArchived);
        if (workspaceId is { } ws) visible = visible.Where(p => p.WorkspaceId == ws);
        var visibleTasks = db.Tasks.AsNoTracking().Where(t => !t.IsArchived && visible.Any(p => p.Id == t.ProjectId));
        var myOpen = visibleTasks.Where(t => t.Assignees.Any(a => a.UserId == me) && t.Status != TaskItemStatus.Done && t.Status != TaskItemStatus.Cancelled);

        var workspaces = workspaceId is null ? await db.WorkspaceMembers.CountAsync(m => m.UserId == me && !m.Workspace!.IsArchived, ct) : 1;
        var activeProjects = await visible.CountAsync(p => p.Status == ProjectStatus.Active, ct);
        var myOpenCount = await myOpen.CountAsync(ct);
        var myOverdue = await myOpen.CountAsync(t => t.DueDate != null && t.DueDate < today, ct);
        var myDueToday = await myOpen.CountAsync(t => t.DueDate == today, ct);
        var myDueWeek = await myOpen.CountAsync(t => t.DueDate != null && t.DueDate >= today && t.DueDate <= weekEnd, ct);
        var unread = await db.Notifications.CountAsync(n => n.UserId == me && !n.IsRead, ct);
        var weekAgo = now.AddDays(-7);
        var twoWeeksAgo = now.AddDays(-14);
        var timeQuery = db.TimeEntries.Where(e => e.UserId == me && e.StartedAt >= weekAgo);
        var prevTimeQuery = db.TimeEntries.Where(e => e.UserId == me && e.StartedAt >= twoWeeksAgo && e.StartedAt < weekAgo);
        if (workspaceId is { } w2)
        {
            timeQuery = timeQuery.Where(e => e.Project!.WorkspaceId == w2);
            prevTimeQuery = prevTimeQuery.Where(e => e.Project!.WorkspaceId == w2);
        }
        var tracked = await timeQuery.SumAsync(e => (long?)e.DurationSeconds, ct) ?? 0;
        var prevTracked = await prevTimeQuery.SumAsync(e => (long?)e.DurationSeconds, ct) ?? 0;
        var hasTimer = await db.TimerStates.AnyAsync(t => t.UserId == me, ct);

        var doneCurrentWeek = await visibleTasks.CountAsync(t => t.Status == TaskItemStatus.Done && t.CompletedAt != null && t.CompletedAt >= weekAgo, ct);
        var donePrevWeek = await visibleTasks.CountAsync(t => t.Status == TaskItemStatus.Done && t.CompletedAt != null && t.CompletedAt >= twoWeeksAgo && t.CompletedAt < weekAgo, ct);

        var statusCounts = await visibleTasks.GroupBy(t => t.Status).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var statuses = Enum.GetValues<TaskItemStatus>();
        var distribution = new ChartDto(statuses.Select(s => s.ToString()).ToList(),
            [new ChartSeriesDto("Tasks", statuses.Select(s => (double)(statusCounts.FirstOrDefault(x => x.Key == s)?.Count ?? 0)).ToList())]);

        var upcoming = (await myOpen.OrderBy(t => t.DueDate == null).ThenBy(t => t.DueDate).ThenBy(t => t.Id).Take(8)
                .Select(TaskProjections.Row(db)).ToListAsync(ct))
            .Select(r => TaskProjections.ToListItem(r, today)).ToList();

        var visibleIds = visible.Select(p => p.Id);
        var memberWs = access.MemberWorkspaceIds(me);
        var activity = db.ActivityLogs.AsNoTracking().Where(a => memberWs.Contains(a.WorkspaceId) &&
                                                                 (a.ProjectId == null || visibleIds.Contains(a.ProjectId.Value)));
        if (workspaceId is { } w3) activity = activity.Where(a => a.WorkspaceId == w3);
        var recent = await activity.OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id).Take(15)
            .Select(a => new ActivityDto(a.Id, a.ActionType, a.Summary, a.ActorId, a.Actor!.FullName, a.ProjectId, a.TaskId, a.CreatedAt))
            .ToListAsync(ct);

        var comparison = new DashboardComparisonDto(
            doneCurrentWeek, donePrevWeek, DeltaPercent(doneCurrentWeek, donePrevWeek),
            tracked, prevTracked, DeltaPercent(tracked, prevTracked));

        return new DashboardOverviewDto(
            new DashboardCountsDto(workspaces, activeProjects, myOpenCount, myOverdue, myDueToday, myDueWeek, unread, tracked, hasTimer),
            distribution, upcoming, recent, comparison);
    }

    private static double? DeltaPercent(double current, double previous) =>
        previous <= 0 ? (current > 0 ? 100.0 : 0.0) : Math.Round((current - previous) / previous * 100.0, 1);
}
