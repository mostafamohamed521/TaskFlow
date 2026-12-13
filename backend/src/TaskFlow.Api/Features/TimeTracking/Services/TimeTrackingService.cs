using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.TimeTracking;

/// <summary>
/// Timer + manual time entries. Policy: users can only create/edit/delete their OWN entries; workspace Owner/Admin
/// can READ team entries and timesheets but not modify them. All timestamps are server-generated or validated UTC.
/// </summary>
public sealed class TimeTrackingService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IAccessService access,
    TimeProvider clock) : ITimeTrackingService
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    // ------------------------------------------------------------ timer

    public async Task<ActiveTimerDto> GetActiveTimerAsync(CancellationToken ct)
    {
        var userId = currentUser.UserId;
        return new ActiveTimerDto(await LoadTimerDtoAsync(userId, ct));
    }

    public async Task<TimerDto> StartAsync(StartTimerRequest r, CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var projectId = r.ProjectId!.Value;
        await access.RequireProjectAsync(projectId, ProjectPermission.Edit, ct, requireWritable: true);
        await EnsureTaskInProjectAsync(projectId, r.TaskId, ct);

        if (await db.TimerStates.AnyAsync(t => t.UserId == userId, ct))
            throw new ConflictException("A timer is already running. Stop it before starting a new one.", "timer_already_running");

        var now = Now;
        db.TimerStates.Add(new TimerState
        {
            UserId = userId, ProjectId = projectId, TaskId = r.TaskId, Description = TextNormalizer.CleanOptional(r.Description),
            IsBillable = r.IsBillable, Status = TimerStatus.Running, StartedAt = now, RunningSince = now, AccumulatedSeconds = 0
        });
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (DbExceptionClassifier.IsUniqueViolation(ex))
        {
            // Lost the race against a concurrent start: the primary key (UserId) guarantees a single active timer.
            throw new ConflictException("A timer is already running. Stop it before starting a new one.", "timer_already_running");
        }
        return (await LoadTimerDtoAsync(userId, ct))!;
    }

    public async Task<TimerDto> PauseAsync(CancellationToken ct)
    {
        var timer = await LoadTrackedTimerAsync(ct);
        if (timer.Status == TimerStatus.Paused) throw new ConflictException("The timer is already paused.", "timer_already_paused");
        var now = Now;
        timer.AccumulatedSeconds = TimerMath.Elapsed(timer.AccumulatedSeconds, timer.RunningSince, now);
        timer.RunningSince = null;
        timer.Status = TimerStatus.Paused;
        await db.SaveChangesAsync(ct); // RowVersion: concurrent pause/stop => 409
        return (await LoadTimerDtoAsync(timer.UserId, ct))!;
    }

    public async Task<TimerDto> ResumeAsync(CancellationToken ct)
    {
        var timer = await LoadTrackedTimerAsync(ct);
        if (timer.Status == TimerStatus.Running) throw new ConflictException("The timer is already running.", "timer_already_running");
        await access.RequireProjectAsync(timer.ProjectId, ProjectPermission.Edit, ct, requireWritable: true);
        timer.RunningSince = Now;
        timer.Status = TimerStatus.Running;
        await db.SaveChangesAsync(ct);
        return (await LoadTimerDtoAsync(timer.UserId, ct))!;
    }

    public async Task<TimerDto> SwitchActiveAsync(SwitchTimerRequest r, CancellationToken ct)
    {
        var timer = await LoadTrackedTimerAsync(ct);
        var targetProjectId = r.ProjectId ?? timer.ProjectId;
        await access.RequireProjectAsync(targetProjectId, ProjectPermission.Edit, ct, requireWritable: true);

        Guid? targetTaskId = r.ClearTask ? null : (r.TaskId ?? (targetProjectId == timer.ProjectId ? timer.TaskId : null));
        await EnsureTaskInProjectAsync(targetProjectId, targetTaskId, ct);

        timer.ProjectId = targetProjectId;
        timer.TaskId = targetTaskId;
        if (r.Description is not null) timer.Description = TextNormalizer.CleanOptional(r.Description);
        if (r.IsBillable is { } billable) timer.IsBillable = billable;
        await db.SaveChangesAsync(ct);
        return (await LoadTimerDtoAsync(timer.UserId, ct))!;
    }

    public async Task<StopTimerResultDto> StopAsync(CancellationToken ct)
    {
        var timer = await LoadTrackedTimerAsync(ct);
        var now = Now;
        // Worked time excludes paused segments and can never exceed wall-clock time since the start.
        var seconds = Math.Min(TimerMath.Elapsed(timer.AccumulatedSeconds, timer.RunningSince, now), TimerMath.Duration(timer.StartedAt, now));
        var entry = new TimeEntry
        {
            Id = Guid.CreateVersion7(),
            UserId = timer.UserId,
            ProjectId = timer.ProjectId,
            TaskId = timer.TaskId,
            StartedAt = timer.StartedAt,
            EndedAt = now < timer.StartedAt ? timer.StartedAt : now,
            DurationSeconds = seconds,
            Description = timer.Description,
            IsBillable = timer.IsBillable,
            Source = TimeEntrySource.Timer,
            CreatedAt = now
        };
        db.TimeEntries.Add(entry);
        db.TimerStates.Remove(timer);
        // Entry insert + timer delete commit together; the RowVersion check on the timer row makes a concurrent
        // second stop fail (409) instead of double-counting.
        await db.SaveChangesAsync(ct);
        return new StopTimerResultDto(await GetEntryAsync(entry.Id, ct));
    }

    public async Task DiscardAsync(CancellationToken ct)
    {
        var timer = await LoadTrackedTimerAsync(ct);
        db.TimerStates.Remove(timer);
        await db.SaveChangesAsync(ct);
    }

    private async Task<TimerState> LoadTrackedTimerAsync(CancellationToken ct)
    {
        var userId = currentUser.UserId;
        return await db.TimerStates.FirstOrDefaultAsync(t => t.UserId == userId, ct)
               ?? throw new ConflictException("No timer is running.", "no_active_timer");
    }

    private async Task<TimerDto?> LoadTimerDtoAsync(Guid userId, CancellationToken ct)
    {
        var t = await db.TimerStates.AsNoTracking().Where(x => x.UserId == userId)
            .Select(x => new
            {
                x.ProjectId, ProjectName = x.Project!.Name, x.TaskId, TaskTitle = x.Task != null ? x.Task.Title : null, x.Description,
                x.IsBillable, x.Status, x.StartedAt, x.RunningSince, x.AccumulatedSeconds
            })
            .FirstOrDefaultAsync(ct);
        if (t is null) return null;
        var now = Now;
        return new TimerDto(t.ProjectId, t.ProjectName, t.TaskId, t.TaskTitle, t.Description, t.IsBillable, t.Status, t.StartedAt,
            t.RunningSince, t.AccumulatedSeconds, TimerMath.Elapsed(t.AccumulatedSeconds, t.RunningSince, now), now);
    }

    // ------------------------------------------------------------ entries

    public async Task<PagedResult<TimeEntryDto>> ListEntriesAsync(TimeEntryListQuery query, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var q = db.TimeEntries.AsNoTracking();

        var teamView = query.AllUsers || (query.UserId is { } other && other != me);
        if (teamView)
        {
            if (query.WorkspaceId is not { } wsId)
                throw new ValidationAppException("workspaceId", "workspaceId is required to view other members' time.");
            await access.RequireWorkspaceAsync(wsId, WorkspaceAction.ViewTeamReports, ct);
            q = q.Where(e => e.Project!.WorkspaceId == wsId);
            if (!query.AllUsers) q = q.Where(e => e.UserId == query.UserId);
        }
        else
        {
            q = q.Where(e => e.UserId == me);
            if (query.WorkspaceId is { } ws)
            {
                await access.RequireWorkspaceAsync(ws, WorkspaceAction.View, ct);
                q = q.Where(e => e.Project!.WorkspaceId == ws);
            }
        }

        if (query.ProjectId is { } pid) q = q.Where(e => e.ProjectId == pid);
        if (query.TaskId is { } tid) q = q.Where(e => e.TaskId == tid);
        if (query.From is { } from) { var f = TimerMath.ToUtc(from); q = q.Where(e => e.EndedAt >= f); }
        if (query.To is { } to) { var t = TimerMath.ToUtc(to); q = q.Where(e => e.StartedAt < t); }
        if (query.IsBillable is { } b) q = q.Where(e => e.IsBillable == b);
        if (query.SearchTerm is { } s) q = q.Where(e => e.Description != null && e.Description.Contains(s));

        var ordered = (query.SortBy?.ToLowerInvariant()) switch
        {
            "duration" => q.OrderByDir(e => e.DurationSeconds, query.Descending),
            _ => query.SortDir is null ? q.OrderByDescending(e => e.StartedAt) : q.OrderByDir(e => e.StartedAt, query.Descending)
        };
        return await ordered.ThenBy(e => e.Id)
            .Select(e => new TimeEntryDto(e.Id, e.UserId, e.User!.FullName, e.Project!.WorkspaceId, e.ProjectId, e.Project.Name, e.TaskId,
                e.Task != null ? e.Task.Title : null, e.StartedAt, e.EndedAt, e.DurationSeconds, e.Description, e.IsBillable, e.Source,
                e.CreatedAt, e.UpdatedAt, e.UserId == me))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<TimeEntryDto> GetEntryAsync(Guid id, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var dto = await db.TimeEntries.AsNoTracking().Where(e => e.Id == id)
            .Select(e => new TimeEntryDto(e.Id, e.UserId, e.User!.FullName, e.Project!.WorkspaceId, e.ProjectId, e.Project.Name, e.TaskId,
                e.Task != null ? e.Task.Title : null, e.StartedAt, e.EndedAt, e.DurationSeconds, e.Description, e.IsBillable, e.Source,
                e.CreatedAt, e.UpdatedAt, e.UserId == me))
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Time entry");

        if (dto.UserId != me)
        {
            // Other people's entries are only visible to workspace Owner/Admin; otherwise behave as missing.
            var role = await access.GetWorkspaceRoleAsync(dto.WorkspaceId, me, ct);
            if (role is null || !PermissionRules.Can(role.Value, WorkspaceAction.ViewTeamReports)) throw new NotFoundException("Time entry");
        }
        return dto;
    }

    public async Task<TimeEntryDto> CreateEntryAsync(CreateTimeEntryRequest r, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var projectId = r.ProjectId!.Value;
        await access.RequireProjectAsync(projectId, ProjectPermission.Edit, ct, requireWritable: true);
        await EnsureTaskInProjectAsync(projectId, r.TaskId, ct);
        var start = TimerMath.ToUtc(r.StartedAt!.Value);
        var end = TimerMath.ToUtc(r.EndedAt!.Value);
        var error = TimerMath.ValidateManualRange(start, end, Now);
        if (error is not null) throw new ValidationAppException("endedAt", error);
        await EnsureNoOverlapAsync(me, start, end, null, ct);

        var entry = new TimeEntry
        {
            Id = Guid.CreateVersion7(), UserId = me, ProjectId = projectId, TaskId = r.TaskId, StartedAt = start, EndedAt = end,
            DurationSeconds = TimerMath.Duration(start, end), Description = TextNormalizer.CleanOptional(r.Description),
            IsBillable = r.IsBillable, Source = TimeEntrySource.Manual, CreatedAt = Now
        };
        db.TimeEntries.Add(entry);
        await db.SaveChangesAsync(ct);
        return await GetEntryAsync(entry.Id, ct);
    }

    public async Task<TimeEntryDto> UpdateEntryAsync(Guid id, UpdateTimeEntryRequest r, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var entry = await db.TimeEntries.FirstOrDefaultAsync(e => e.Id == id, ct) ?? throw new NotFoundException("Time entry");
        if (entry.UserId != me) { await GetEntryAsync(id, ct); throw new ForbiddenException("You can only edit your own time entries."); }
        await access.RequireProjectAsync(entry.ProjectId, ProjectPermission.Edit, ct, requireWritable: true);

        if (r.ClearTask) entry.TaskId = null;
        else if (r.TaskId is { } taskId) { await EnsureTaskInProjectAsync(entry.ProjectId, taskId, ct); entry.TaskId = taskId; }
        if (r.Description is not null) entry.Description = TextNormalizer.CleanOptional(r.Description);
        if (r.IsBillable is { } b) entry.IsBillable = b;

        if (r.StartedAt is not null || r.EndedAt is not null)
        {
            var start = r.StartedAt is { } s ? TimerMath.ToUtc(s) : entry.StartedAt;
            var end = r.EndedAt is { } e ? TimerMath.ToUtc(e) : entry.EndedAt;
            var error = TimerMath.ValidateManualRange(start, end, Now);
            if (error is not null) throw new ValidationAppException("endedAt", error);
            await EnsureNoOverlapAsync(me, start, end, id, ct);
            entry.StartedAt = start;
            entry.EndedAt = end;
            entry.DurationSeconds = TimerMath.Duration(start, end);
            entry.Source = TimeEntrySource.Manual; // edited timer entries become manual (paused time no longer derivable)
        }
        await db.SaveChangesAsync(ct);
        return await GetEntryAsync(id, ct);
    }

    public async Task DeleteEntryAsync(Guid id, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var entry = await db.TimeEntries.FirstOrDefaultAsync(e => e.Id == id, ct) ?? throw new NotFoundException("Time entry");
        if (entry.UserId != me) { await GetEntryAsync(id, ct); throw new ForbiddenException("You can only delete your own time entries."); }
        db.TimeEntries.Remove(entry);
        await db.SaveChangesAsync(ct);
    }

    public async Task<TimesheetDto> GetTimesheetAsync(TimesheetQuery query, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var userId = query.UserId ?? me;
        if (userId != me)
        {
            if (query.WorkspaceId is not { } wsId)
                throw new ValidationAppException("workspaceId", "workspaceId is required to view another member's timesheet.");
            await access.RequireWorkspaceAsync(wsId, WorkspaceAction.ViewTeamReports, ct);
        }
        else if (query.WorkspaceId is { } ws)
        {
            await access.RequireWorkspaceAsync(ws, WorkspaceAction.View, ct);
        }

        var tzId = query.TimeZone ?? "UTC";
        var tz = TimeZoneInfo.FindSystemTimeZoneById(tzId);
        var from = query.From!.Value;
        var to = query.To!.Value;
        // Convert the local-day range to UTC instants (inclusive start, exclusive end).
        var fromUtc = TimeZoneInfo.ConvertTimeToUtc(from.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified), tz);
        var toUtc = TimeZoneInfo.ConvertTimeToUtc(to.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified), tz);

        var q = db.TimeEntries.AsNoTracking().Where(e => e.UserId == userId && e.StartedAt >= fromUtc && e.StartedAt < toUtc);
        if (query.WorkspaceId is { } w) q = q.Where(e => e.Project!.WorkspaceId == w);
        if (query.ProjectId is { } p) q = q.Where(e => e.ProjectId == p);

        var rows = await q.Select(e => new
        {
            e.StartedAt, e.DurationSeconds, e.IsBillable, e.ProjectId, ProjectName = e.Project!.Name,
            e.TaskId, TaskTitle = e.Task != null ? e.Task.Title : null
        }).Take(20_000).ToListAsync(ct);

        var days = new List<TimesheetDayDto>();
        for (var d = from; d <= to; d = d.AddDays(1))
        {
            var inDay = rows.Where(r => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(r.StartedAt, tz)) == d).ToList();
            days.Add(new TimesheetDayDto(d, inDay.Sum(r => r.DurationSeconds), inDay.Where(r => r.IsBillable).Sum(r => r.DurationSeconds), inDay.Count));
        }
        var byProject = rows.GroupBy(r => new { r.ProjectId, r.ProjectName })
            .Select(g => new TimeBucketDto(g.Key.ProjectId, g.Key.ProjectName, g.Sum(x => x.DurationSeconds), g.Where(x => x.IsBillable).Sum(x => x.DurationSeconds)))
            .OrderByDescending(b => b.TotalSeconds).ToList();
        var byTask = rows.Where(r => r.TaskId != null).GroupBy(r => new { TaskId = r.TaskId!.Value, r.TaskTitle })
            .Select(g => new TimeBucketDto(g.Key.TaskId, g.Key.TaskTitle ?? "(deleted task)", g.Sum(x => x.DurationSeconds), g.Where(x => x.IsBillable).Sum(x => x.DurationSeconds)))
            .OrderByDescending(b => b.TotalSeconds).Take(50).ToList();
        var userName = await db.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstOrDefaultAsync(ct) ?? "";

        return new TimesheetDto(from, to, tzId, userId, userName, rows.Sum(r => r.DurationSeconds),
            rows.Where(r => r.IsBillable).Sum(r => r.DurationSeconds), days, byProject, byTask);
    }

    private async Task EnsureTaskInProjectAsync(Guid projectId, Guid? taskId, CancellationToken ct)
    {
        if (taskId is not { } id) return;
        var ok = await db.Tasks.AnyAsync(t => t.Id == id && t.ProjectId == projectId && !t.IsArchived, ct);
        if (!ok) throw new BusinessRuleException("The task must be an active task of the selected project.", "invalid_task");
    }

    private async Task EnsureNoOverlapAsync(Guid userId, DateTime start, DateTime end, Guid? excludeId, CancellationToken ct)
    {
        var overlap = await db.TimeEntries.AnyAsync(e => e.UserId == userId && e.Id != excludeId && e.StartedAt < end && start < e.EndedAt, ct);
        if (overlap) throw new ConflictException("This entry overlaps another of your time entries.", "time_entry_overlap");
    }
}
