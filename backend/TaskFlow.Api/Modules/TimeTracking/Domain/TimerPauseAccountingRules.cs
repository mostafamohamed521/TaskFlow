using TaskFlow.Api.Domain;

namespace TaskFlow.Api.Modules.TimeTracking.Domain;

public enum TimerSessionStatus
{
    Running = 0,
    Paused = 1,
    Stopped = 2
}

public sealed record TimerPauseInterval(DateTimeOffset PausedAtUtc, DateTimeOffset? ResumedAtUtc);

public sealed record TimerSessionSnapshot
{
    public required Guid SessionId { get; init; }
    public required Guid UserId { get; init; }
    public required Guid ProjectId { get; init; }
    public required DateTimeOffset StartedAtUtc { get; init; }
    public required TimerSessionStatus Status { get; init; }
    public IReadOnlyList<TimerPauseInterval> Pauses { get; init; } = [];
    public DateTimeOffset? StoppedAtUtc { get; init; }
}

public static class TimerPauseAccountingRules
{
    public static void EnsureNoDuplicateActiveTimer(
        IEnumerable<TimerSessionSnapshot> existingSessions,
        Guid userId,
        Guid? candidateSessionId = null)
    {
        ArgumentNullException.ThrowIfNull(existingSessions);

        if (userId == Guid.Empty)
        {
            throw new DomainRuleViolationException("User ID is required for timer checks.");
        }

        bool hasActiveSession = existingSessions.Any(s =>
            s.UserId == userId &&
            s.SessionId != candidateSessionId &&
            (s.Status == TimerSessionStatus.Running || s.Status == TimerSessionStatus.Paused));

        if (hasActiveSession)
        {
            throw new DomainRuleViolationException("User already has an active or paused timer session.");
        }
    }

    public static TimeSpan CalculateActiveDuration(
        TimerSessionSnapshot session,
        DateTimeOffset asOfUtc)
    {
        ArgumentNullException.ThrowIfNull(session);

        DateTimeOffset effectiveEnd = session.Status == TimerSessionStatus.Stopped && session.StoppedAtUtc.HasValue
            ? session.StoppedAtUtc.Value
            : asOfUtc;

        if (effectiveEnd < session.StartedAtUtc)
        {
            throw new DomainRuleViolationException("Timer evaluation timestamp cannot precede start time.");
        }

        TimeSpan grossDuration = effectiveEnd - session.StartedAtUtc;
        TimeSpan pausedDuration = TimeSpan.Zero;

        foreach (TimerPauseInterval pause in session.Pauses)
        {
            if (pause.ResumedAtUtc.HasValue && pause.ResumedAtUtc.Value < pause.PausedAtUtc)
            {
                throw new DomainRuleViolationException("Pause resume timestamp cannot precede pause timestamp.");
            }

            if (pause.PausedAtUtc >= effectiveEnd)
            {
                continue;
            }

            DateTimeOffset pauseStart = pause.PausedAtUtc < session.StartedAtUtc
                ? session.StartedAtUtc
                : pause.PausedAtUtc;

            DateTimeOffset rawResume = pause.ResumedAtUtc ?? effectiveEnd;
            DateTimeOffset pauseEnd = rawResume > effectiveEnd ? effectiveEnd : rawResume;

            if (pauseEnd > pauseStart)
            {
                pausedDuration += pauseEnd - pauseStart;
            }
        }

        TimeSpan netDuration = grossDuration - pausedDuration;
        return netDuration > TimeSpan.Zero ? netDuration : TimeSpan.Zero;
    }

    public static void ValidatePauseResumeTransition(
        TimerSessionSnapshot session,
        bool isResumeAction,
        DateTimeOffset actionAtUtc)
    {
        ArgumentNullException.ThrowIfNull(session);

        if (session.Status == TimerSessionStatus.Stopped)
        {
            throw new DomainRuleViolationException("Stopped timer cannot be paused or resumed.");
        }

        if (actionAtUtc < session.StartedAtUtc)
        {
            throw new DomainRuleViolationException("Timer transition timestamp cannot precede start time.");
        }

        if (!isResumeAction && session.Status == TimerSessionStatus.Paused)
        {
            throw new DomainRuleViolationException("Timer is already paused.");
        }

        if (isResumeAction && session.Status == TimerSessionStatus.Running)
        {
            throw new DomainRuleViolationException("Timer is already running.");
        }
    }
}