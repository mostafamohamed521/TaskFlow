namespace TaskFlow.Api.Common.Time;

/// <summary>
/// UTC interval representing inclusive workspace-local dates as a half-open range.
/// </summary>
public sealed record WorkspaceDateRange(DateTimeOffset StartInclusiveUtc, DateTimeOffset EndExclusiveUtc);

/// <summary>
/// Converts date-only filters using the explicitly configured workspace time zone.
/// </summary>
public static class WorkspaceDateRangeConverter
{
    /// <summary>
    /// Converts inclusive local dates into UTC boundaries suitable for database queries.
    /// </summary>
    public static WorkspaceDateRange ToUtcBounds(
        DateOnly fromInclusive,
        DateOnly toInclusive,
        TimeZoneInfo workspaceTimeZone)
    {
        ArgumentNullException.ThrowIfNull(workspaceTimeZone);

        if (fromInclusive > toInclusive)
        {
            throw new ArgumentException("The start date must be on or before the end date.");
        }

        if (toInclusive == DateOnly.MaxValue)
        {
            throw new ArgumentOutOfRangeException(nameof(toInclusive), "The exclusive end boundary cannot be represented.");
        }

        var localStart = fromInclusive.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
        var localEndExclusive = toInclusive.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);

        return new WorkspaceDateRange(
            ResolveBoundary(localStart, workspaceTimeZone, isStartBoundary: true),
            ResolveBoundary(localEndExclusive, workspaceTimeZone, isStartBoundary: false));
    }

    private static DateTimeOffset ResolveBoundary(
        DateTime localBoundary,
        TimeZoneInfo timeZone,
        bool isStartBoundary)
    {
        var adjustedBoundary = DateTime.SpecifyKind(localBoundary, DateTimeKind.Unspecified);
        var attempts = 0;

        while (timeZone.IsInvalidTime(adjustedBoundary))
        {
            if (++attempts > 24 * 60)
            {
                throw new InvalidTimeZoneException("Could not resolve a local date boundary in the workspace time zone.");
            }

            adjustedBoundary = adjustedBoundary.AddMinutes(1);
        }

        TimeSpan offset;

        if (timeZone.IsAmbiguousTime(adjustedBoundary))
        {
            var offsets = timeZone.GetAmbiguousTimeOffsets(adjustedBoundary);
            offset = isStartBoundary ? offsets.Max() : offsets.Min();
        }
        else
        {
            offset = timeZone.GetUtcOffset(adjustedBoundary);
        }

        return new DateTimeOffset(adjustedBoundary, offset).ToUniversalTime();
    }
}
