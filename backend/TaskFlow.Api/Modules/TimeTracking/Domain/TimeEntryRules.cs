using TaskFlow.Api.Domain;

namespace TaskFlow.Api.Modules.TimeTracking.Domain;

public sealed record TimeEntryInterval(
    Guid EntryId,
    Guid UserId,
    Guid WorkspaceId,
    Guid ProjectId,
    Guid? TaskId,
    DateTimeOffset StartedAtUtc,
    DateTimeOffset EndedAtUtc);

/// <summary>
/// Pure validation and interval calculations for recorded time.
/// </summary>
public static class TimeEntryRules
{
    public static long GetDurationSeconds(DateTimeOffset startedAt, DateTimeOffset endedAt)
    {
        var elapsed = (endedAt.ToUniversalTime() - startedAt.ToUniversalTime()).TotalSeconds;

        if (elapsed <= 0)
        {
            throw new DomainRuleViolationException("The end time must be after the start time.");
        }

        return checked((long)Math.Floor(elapsed));
    }

    /// <summary>
    /// Checks owner-wide overlaps using half-open intervals; adjacent entries do not overlap.
    /// </summary>
    public static bool HasOwnerOverlap(
        TimeEntryInterval candidate,
        IEnumerable<TimeEntryInterval> existingEntries,
        Guid? excludingEntryId = null)
    {
        ArgumentNullException.ThrowIfNull(existingEntries);

        var candidateStart = candidate.StartedAtUtc.ToUniversalTime();
        var candidateEnd = candidate.EndedAtUtc.ToUniversalTime();
        _ = GetDurationSeconds(candidateStart, candidateEnd);

        return existingEntries.Any(existing =>
        {
            if (existing.UserId != candidate.UserId
                || (excludingEntryId.HasValue && existing.EntryId == excludingEntryId.Value))
            {
                return false;
            }

            var existingStart = existing.StartedAtUtc.ToUniversalTime();
            var existingEnd = existing.EndedAtUtc.ToUniversalTime();
            _ = GetDurationSeconds(existingStart, existingEnd);

            return candidateStart < existingEnd && existingStart < candidateEnd;
        });
    }
}
