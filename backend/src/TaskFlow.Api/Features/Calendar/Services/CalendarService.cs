using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;

namespace TaskFlow.Api.Features.Calendar;

public sealed class CalendarService(TaskFlowDbContext db, ICurrentUser currentUser, IAccessService access, TimeProvider clock) : ICalendarService
{
    public async Task<IReadOnlyList<CalendarItemDto>> GetItemsAsync(CalendarQuery query, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var from = TimerMath.ToUtc(query.From!.Value);
        var to = TimerMath.ToUtc(query.To!.Value);
        var fromDate = DateOnly.FromDateTime(from);
        var toDate = DateOnly.FromDateTime(to);
        if (query.WorkspaceId is { } wsCheck) await access.RequireWorkspaceAsync(wsCheck, WorkspaceAction.View, ct);
        if (query.ProjectId is { } pCheck) await access.RequireProjectAsync(pCheck, ProjectPermission.View, ct);

        var visible = access.VisibleProjects(me).Where(p => !p.IsArchived);
        if (query.WorkspaceId is { } ws) visible = visible.Where(p => p.WorkspaceId == ws);
        if (query.ProjectId is { } pid) visible = visible.Where(p => p.Id == pid);

        var items = new List<CalendarItemDto>();

        if (query.IncludeTasks)
        {
            var tasks = db.Tasks.AsNoTracking().Where(t => !t.IsArchived && t.DueDate != null &&
                visible.Any(p => p.Id == t.ProjectId) &&
                t.DueDate >= fromDate && (t.StartDate ?? t.DueDate) <= toDate);
            if (query.MineOnly) tasks = tasks.Where(t => t.Assignees.Any(a => a.UserId == me));
            var rows = await tasks.OrderBy(t => t.DueDate).ThenBy(t => t.Id).Take(2000)
                .Select(t => new { t.Id, t.Title, t.StartDate, t.DueDate, t.Status, t.Priority, t.ProjectId, ProjectName = t.Project!.Name, t.Project.WorkspaceId })
                .ToListAsync(ct);
            items.AddRange(rows.Select(t =>
            {
                var start = t.StartDate is { } s && s <= t.DueDate!.Value ? s : t.DueDate!.Value;
                return new CalendarItemDto($"task:{t.Id}", CalendarItemSource.TaskDue, t.Id, t.Title,
                    start.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc), t.DueDate!.Value.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
                    true, t.WorkspaceId, t.ProjectId, t.ProjectName, t.Status, t.Priority, null, false);
            }));
        }

        if (query.IncludeProjects)
        {
            var projects = await visible.AsNoTracking().Where(p => p.DueDate != null && p.DueDate >= fromDate && p.DueDate <= toDate)
                .OrderBy(p => p.DueDate).ThenBy(p => p.Id).Take(500)
                .Select(p => new { p.Id, p.Name, p.DueDate, p.WorkspaceId, p.Priority }).ToListAsync(ct);
            items.AddRange(projects.Select(p => new CalendarItemDto($"project:{p.Id}", CalendarItemSource.ProjectDue, p.Id, $"{p.Name} (due)",
                p.DueDate!.Value.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc), p.DueDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
                true, p.WorkspaceId, p.Id, p.Name, null, p.Priority, null, false)));
        }

        if (query.IncludeEvents)
        {
            var workspaceIds = access.MemberWorkspaceIds(me);
            var visibleIds = visible.Select(p => p.Id);
            var events = db.CalendarEvents.AsNoTracking().Where(e =>
                workspaceIds.Contains(e.WorkspaceId) &&
                e.StartAt < to && e.EndAt >= from &&
                (e.Visibility == CalendarEventVisibility.Workspace || e.CreatedById == me) &&
                (e.ProjectId == null || visibleIds.Contains(e.ProjectId.Value)));
            if (query.WorkspaceId is { } w) events = events.Where(e => e.WorkspaceId == w);
            if (query.ProjectId is { } p) events = events.Where(e => e.ProjectId == p);
            var rows = await events.OrderBy(e => e.StartAt).ThenBy(e => e.Id).Take(2000)
                .Select(e => new { e.Id, e.Title, e.StartAt, e.EndAt, e.AllDay, e.WorkspaceId, e.ProjectId, ProjectName = e.Project != null ? e.Project.Name : null, e.Visibility, e.CreatedById })
                .ToListAsync(ct);
            var adminWorkspaces = await db.WorkspaceMembers.Where(m => m.UserId == me && (m.Role == Workspaces.WorkspaceRole.Owner || m.Role == Workspaces.WorkspaceRole.Admin))
                .Select(m => m.WorkspaceId).ToListAsync(ct);
            items.AddRange(rows.Select(e => new CalendarItemDto($"event:{e.Id}", CalendarItemSource.Event, e.Id, e.Title, e.StartAt, e.EndAt, e.AllDay,
                e.WorkspaceId, e.ProjectId, e.ProjectName, null, null, e.Visibility, e.CreatedById == me || adminWorkspaces.Contains(e.WorkspaceId))));
        }

        return items.OrderBy(i => i.Start).ThenBy(i => i.Id, StringComparer.Ordinal).ToList();
    }

    public async Task<CalendarEventDto> GetEventAsync(Guid id, CancellationToken ct)
    {
        var (ev, canEdit) = await LoadVisibleEventAsync(id, ct);
        return ToDto(ev, canEdit);
    }

    public async Task<CalendarEventDto> CreateEventAsync(CreateCalendarEventRequest r, CancellationToken ct)
    {
        var wsId = r.WorkspaceId!.Value;
        await access.RequireWorkspaceAsync(wsId, WorkspaceAction.ManageCalendar, ct, requireActive: true);
        if (r.ProjectId is { } pid)
        {
            var acc = await access.RequireProjectAsync(pid, ProjectPermission.Edit, ct, requireWritable: true);
            if (acc.WorkspaceId != wsId) throw new BusinessRuleException("The project belongs to a different workspace.", "cross_workspace");
        }
        var ev = new CalendarEvent
        {
            Id = Guid.CreateVersion7(), WorkspaceId = wsId, ProjectId = r.ProjectId, Title = r.Title.Trim(),
            Description = TextNormalizer.CleanOptional(r.Description), Location = TextNormalizer.CleanOptional(r.Location),
            StartAt = TimerMath.ToUtc(r.StartAt!.Value), EndAt = TimerMath.ToUtc(r.EndAt!.Value), AllDay = r.AllDay,
            Visibility = r.Visibility, CreatedById = currentUser.UserId, CreatedAt = clock.GetUtcNow().UtcDateTime
        };
        db.CalendarEvents.Add(ev);
        await db.SaveChangesAsync(ct);
        return await GetEventAsync(ev.Id, ct);
    }

    public async Task<CalendarEventDto> UpdateEventAsync(Guid id, UpdateCalendarEventRequest r, CancellationToken ct)
    {
        var (_, canEdit) = await LoadVisibleEventAsync(id, ct);
        if (!canEdit) throw new ForbiddenException("Only the creator or a workspace admin can change this event.");
        var ev = await db.CalendarEvents.FirstAsync(e => e.Id == id, ct);
        await access.RequireWorkspaceAsync(ev.WorkspaceId, WorkspaceAction.View, ct, requireActive: true);
        if (r.Title is not null) ev.Title = r.Title.Trim();
        if (r.Description is not null) ev.Description = TextNormalizer.CleanOptional(r.Description);
        if (r.Location is not null) ev.Location = TextNormalizer.CleanOptional(r.Location);
        if (r.StartAt is { } s) ev.StartAt = TimerMath.ToUtc(s);
        if (r.EndAt is { } e) ev.EndAt = TimerMath.ToUtc(e);
        if (r.AllDay is { } ad) ev.AllDay = ad;
        if (r.Visibility is { } v) ev.Visibility = v;
        if (ev.EndAt < ev.StartAt) throw new ValidationAppException("endAt", "The end must not be before the start.");
        if ((ev.EndAt - ev.StartAt).TotalDays > 60) throw new ValidationAppException("endAt", "An event cannot last more than 60 days.");
        await db.SaveChangesAsync(ct);
        return await GetEventAsync(id, ct);
    }

    public async Task DeleteEventAsync(Guid id, CancellationToken ct)
    {
        var (_, canEdit) = await LoadVisibleEventAsync(id, ct);
        if (!canEdit) throw new ForbiddenException("Only the creator or a workspace admin can delete this event.");
        await db.CalendarEvents.Where(e => e.Id == id).ExecuteDeleteAsync(ct);
    }

    private async Task<(CalendarEventDto Event, bool CanEdit)> LoadVisibleEventAsync(Guid id, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var ev = await db.CalendarEvents.AsNoTracking().Where(e => e.Id == id)
            .Select(e => new CalendarEventDto(e.Id, e.WorkspaceId, e.ProjectId, e.Title, e.Description, e.Location, e.StartAt, e.EndAt, e.AllDay,
                e.Visibility, e.CreatedById, e.CreatedBy!.FullName, e.CreatedAt, e.UpdatedAt, false))
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Event");

        var role = await access.GetWorkspaceRoleAsync(ev.WorkspaceId, me, ct) ?? throw new NotFoundException("Event");
        if (ev.Visibility == CalendarEventVisibility.Private && ev.CreatedById != me) throw new NotFoundException("Event");
        if (ev.ProjectId is { } pid && await access.TryGetProjectAccessAsync(pid, me, ct) is null) throw new NotFoundException("Event");
        var canEdit = ev.CreatedById == me || role is Workspaces.WorkspaceRole.Owner or Workspaces.WorkspaceRole.Admin;
        return (ev, canEdit);
    }

    private static CalendarEventDto ToDto(CalendarEventDto e, bool canEdit) => e with { CanEdit = canEdit };
}
