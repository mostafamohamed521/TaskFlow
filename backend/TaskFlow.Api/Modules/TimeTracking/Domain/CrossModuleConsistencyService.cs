using TaskFlow.Api.Domain;

namespace TaskFlow.Api.Modules.TimeTracking.Domain;

public sealed class CrossModuleConsistencyService : ICrossModuleConsistencyService
{
    public ArchivedTaskTimeEntryPolicy EvaluateArchivedTaskTimeEntry(
        ConsistencyCallerContext caller,
        TaskReferenceSnapshot task,
        Guid entryOwnerUserId,
        bool requestedNewEntry = false)
    {
        ArgumentNullException.ThrowIfNull(caller);
        ArgumentNullException.ThrowIfNull(task);

        ValidateCallerAndProject(caller, task.ProjectId);

        if (entryOwnerUserId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Entry owner user ID is required.");
        }

        bool canViewOwnerEntries = caller.IsWorkspaceManagerOrAdmin || caller.RequesterUserId == entryOwnerUserId;
        if (!canViewOwnerEntries)
        {
            throw new DomainRuleViolationException("Caller is not authorized to inspect this user's time records.");
        }

        if (task.LifecycleState != TaskLifecycleState.Archived)
        {
            return new ArchivedTaskTimeEntryPolicy
            {
                IsVisibleToCaller = true,
                AllowsNewEntriesOnArchivedTask = true,
                ReasonCode = "ACTIVE_TASK_ALLOWED"
            };
        }

        if (requestedNewEntry)
        {
            return new ArchivedTaskTimeEntryPolicy
            {
                IsVisibleToCaller = true,
                AllowsNewEntriesOnArchivedTask = false,
                ReasonCode = "ARCHIVED_TASK_NEW_ENTRY_BLOCKED"
            };
        }

        return new ArchivedTaskTimeEntryPolicy
        {
            IsVisibleToCaller = true,
            AllowsNewEntriesOnArchivedTask = false,
            ReasonCode = "ARCHIVED_TASK_HISTORICAL_VISIBLE"
        };
    }

    public TimerAfterProjectArchivePolicy EvaluateTimerAfterProjectArchive(
        ConsistencyCallerContext caller,
        ProjectLifecycleSnapshot project,
        Guid timerOwnerUserId,
        bool hasActiveOrPausedTimer)
    {
        ArgumentNullException.ThrowIfNull(caller);
        ArgumentNullException.ThrowIfNull(project);

        ValidateCallerAndProject(caller, project.ProjectId);

        if (timerOwnerUserId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Timer owner user ID is required.");
        }

        if (!caller.IsWorkspaceManagerOrAdmin && caller.RequesterUserId != timerOwnerUserId)
        {
            throw new DomainRuleViolationException("Caller cannot manage another user's timer state.");
        }

        if (project.LifecycleState != ProjectLifecycleState.Archived)
        {
            return new TimerAfterProjectArchivePolicy
            {
                CanStartNewTimer = true,
                CanResumePausedTimer = true,
                MustStopActiveTimer = false,
                ReasonCode = "PROJECT_ACTIVE"
            };
        }

        return new TimerAfterProjectArchivePolicy
        {
            CanStartNewTimer = false,
            CanResumePausedTimer = false,
            MustStopActiveTimer = hasActiveOrPausedTimer,
            ReasonCode = hasActiveOrPausedTimer
                ? "PROJECT_ARCHIVED_STOP_REQUIRED"
                : "PROJECT_ARCHIVED_TIMER_BLOCKED"
        };
    }

    public Task<IReadOnlyList<TimeSliceSegment>> SplitIntervalAcrossLocalDaysAsync(
        DateTimeOffset startUtc,
        DateTimeOffset endUtc,
        TimeZoneInfo workspaceTimeZone,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(workspaceTimeZone);

        if (endUtc <= startUtc)
        {
            throw new DomainRuleViolationException("Interval end timestamp must be greater than start timestamp.");
        }

        DateTime localStart = TimeZoneInfo.ConvertTime(startUtc, workspaceTimeZone).DateTime;
        DateTime localEnd = TimeZoneInfo.ConvertTime(endUtc, workspaceTimeZone).DateTime;

        DateOnly firstDay = DateOnly.FromDateTime(localStart);
        DateOnly lastDay = DateOnly.FromDateTime(localEnd);

        if (localEnd.TimeOfDay == TimeSpan.Zero && lastDay > firstDay)
        {
            lastDay = lastDay.AddDays(-1);
        }

        List<TimeSliceSegment> segments = [];
        DateOnly currentDay = firstDay;

        while (currentDay <= lastDay)
        {
            cancellationToken.ThrowIfCancellationRequested();

            DateTime dayStartLocal = DateTime.SpecifyKind(
                currentDay.ToDateTime(TimeOnly.MinValue),
                DateTimeKind.Unspecified);

            DateTime nextDayStartLocal = currentDay == DateOnly.MaxValue
                ? DateTime.MaxValue
                : DateTime.SpecifyKind(currentDay.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Unspecified);

            DateTimeOffset dayStartUtc = ResolveLocalBoundaryToUtc(dayStartLocal, workspaceTimeZone, isStart: true);
            DateTimeOffset dayEndUtc = currentDay == DateOnly.MaxValue
                ? DateTimeOffset.MaxValue
                : ResolveLocalBoundaryToUtc(nextDayStartLocal, workspaceTimeZone, isStart: false);

            DateTimeOffset clippedStart = startUtc > dayStartUtc ? startUtc : dayStartUtc;
            DateTimeOffset clippedEnd = endUtc < dayEndUtc ? endUtc : dayEndUtc;

            if (clippedEnd > clippedStart)
            {
                double hours = Math.Round((clippedEnd - clippedStart).TotalHours, 4);
                segments.Add(new TimeSliceSegment
                {
                    LocalDate = currentDay,
                    StartUtc = clippedStart,
                    EndUtc = clippedEnd,
                    Hours = hours
                });
            }

            if (currentDay == DateOnly.MaxValue)
            {
                break;
            }

            currentDay = currentDay.AddDays(1);
        }

        return Task.FromResult<IReadOnlyList<TimeSliceSegment>>(segments);
    }

    private static DateTimeOffset ResolveLocalBoundaryToUtc(
        DateTime localBoundary,
        TimeZoneInfo timeZone,
        bool isStart)
    {
        DateTime adjusted = DateTime.SpecifyKind(localBoundary, DateTimeKind.Unspecified);
        int attempts = 0;

        while (timeZone.IsInvalidTime(adjusted))
        {
            if (++attempts > 24 * 60)
            {
                throw new DomainRuleViolationException("Could not resolve local day boundary in workspace time zone.");
            }

            adjusted = adjusted.AddMinutes(1);
        }

        TimeSpan offset = timeZone.IsAmbiguousTime(adjusted)
            ? (isStart ? timeZone.GetAmbiguousTimeOffsets(adjusted).Max() : timeZone.GetAmbiguousTimeOffsets(adjusted).Min())
            : timeZone.GetUtcOffset(adjusted);

        return new DateTimeOffset(adjusted, offset).ToUniversalTime();
    }

    private static void ValidateCallerAndProject(ConsistencyCallerContext caller, Guid projectId)
    {
        if (caller.RequesterUserId == Guid.Empty || caller.WorkspaceId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Requester and workspace IDs are required.");
        }

        if (projectId == Guid.Empty || !caller.AccessibleProjectIds.Contains(projectId))
        {
            throw new DomainRuleViolationException("Project is outside caller scope.");
        }
    }
}