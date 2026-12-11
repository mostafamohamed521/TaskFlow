using TaskFlow.Api.Domain;

namespace TaskFlow.Api.Modules.TimeTracking.Domain;

public enum TimerStatus
{
    Running,
    Paused,
    Stopped
}

public sealed record TimerSessionState(
    Guid UserId,
    Guid WorkspaceId,
    Guid ProjectId,
    Guid? TaskId,
    DateTimeOffset StartedAtUtc,
    TimerStatus Status,
    long AccumulatedSeconds,
    DateTimeOffset? LastResumedAtUtc,
    DateTimeOffset? PausedAtUtc,
    DateTimeOffset? StoppedAtUtc);

public sealed record StoppedTimer(TimerSessionState Session, long DurationSeconds);

/// <summary>
/// Pure timer transitions. Persistence and cross-request concurrency are the caller's responsibility.
/// </summary>
public static class TimerStateMachine
{
    public static TimerSessionState Start(
        Guid userId,
        Guid workspaceId,
        Guid projectId,
        Guid? taskId,
        DateTimeOffset now)
    {
        if (userId == Guid.Empty || workspaceId == Guid.Empty || projectId == Guid.Empty
            || taskId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Timer identity and project identifiers must be valid.");
        }

        var utcNow = now.ToUniversalTime();

        return new TimerSessionState(
            userId,
            workspaceId,
            projectId,
            taskId,
            utcNow,
            TimerStatus.Running,
            0,
            utcNow,
            null,
            null);
    }

    public static TimerSessionState Pause(TimerSessionState session, Guid actingUserId, DateTimeOffset now)
    {
        EnsureOwner(session, actingUserId);
        EnsureStatus(session, TimerStatus.Running);

        var utcNow = now.ToUniversalTime();
        var lastResumedAt = session.LastResumedAtUtc
            ?? throw new DomainRuleViolationException("A running timer must have a resume timestamp.");
        EnsureNotBefore(utcNow, lastResumedAt);

        return session with
        {
            Status = TimerStatus.Paused,
            AccumulatedSeconds = checked(session.AccumulatedSeconds + WholeSecondsBetween(lastResumedAt, utcNow)),
            LastResumedAtUtc = null,
            PausedAtUtc = utcNow
        };
    }

    public static TimerSessionState Resume(TimerSessionState session, Guid actingUserId, DateTimeOffset now)
    {
        EnsureOwner(session, actingUserId);
        EnsureStatus(session, TimerStatus.Paused);

        var utcNow = now.ToUniversalTime();
        var pausedAt = session.PausedAtUtc
            ?? throw new DomainRuleViolationException("A paused timer must have a pause timestamp.");
        EnsureNotBefore(utcNow, pausedAt);

        return session with
        {
            Status = TimerStatus.Running,
            LastResumedAtUtc = utcNow,
            PausedAtUtc = null
        };
    }

    public static long GetElapsedSeconds(TimerSessionState session, DateTimeOffset now)
    {
        return session.Status switch
        {
            TimerStatus.Running => ElapsedWhileRunning(session, now.ToUniversalTime()),
            TimerStatus.Paused or TimerStatus.Stopped => session.AccumulatedSeconds,
            _ => throw new DomainRuleViolationException("Timer status is invalid.")
        };
    }

    public static StoppedTimer Stop(TimerSessionState session, Guid actingUserId, DateTimeOffset now)
    {
        EnsureOwner(session, actingUserId);

        if (session.Status == TimerStatus.Stopped)
        {
            return new StoppedTimer(session, session.AccumulatedSeconds);
        }

        var utcNow = now.ToUniversalTime();
        var duration = GetElapsedSeconds(session, utcNow);
        var stopped = session with
        {
            Status = TimerStatus.Stopped,
            AccumulatedSeconds = duration,
            LastResumedAtUtc = null,
            PausedAtUtc = null,
            StoppedAtUtc = utcNow
        };

        return new StoppedTimer(stopped, duration);
    }

    private static long ElapsedWhileRunning(TimerSessionState session, DateTimeOffset now)
    {
        var resumedAt = session.LastResumedAtUtc
            ?? throw new DomainRuleViolationException("A running timer must have a resume timestamp.");
        EnsureNotBefore(now, resumedAt);

        return checked(session.AccumulatedSeconds + WholeSecondsBetween(resumedAt, now));
    }

    private static long WholeSecondsBetween(DateTimeOffset start, DateTimeOffset end)
    {
        return checked((long)Math.Floor((end - start).TotalSeconds));
    }

    private static void EnsureOwner(TimerSessionState session, Guid actingUserId)
    {
        if (actingUserId == Guid.Empty || session.UserId != actingUserId)
        {
            throw new DomainRuleViolationException("A timer can only be changed by its owner.");
        }
    }

    private static void EnsureStatus(TimerSessionState session, TimerStatus expected)
    {
        if (session.Status != expected)
        {
            throw new DomainRuleViolationException($"Timer transition requires status {expected}.");
        }
    }

    private static void EnsureNotBefore(DateTimeOffset value, DateTimeOffset boundary)
    {
        if (value < boundary)
        {
            throw new DomainRuleViolationException("Timer transition time cannot precede the current timer state.");
        }
    }
}
