using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

/// <summary>Pure timer arithmetic (unit tested). All inputs are UTC.</summary>
public static class TimerMath
{
    public const long MaxEntrySeconds = 24 * 3600;

    public static long Elapsed(long accumulatedSeconds, DateTime? runningSince, DateTime nowUtc)
    {
        var running = runningSince is { } rs ? Math.Max(0L, (long)Math.Floor((nowUtc - rs).TotalSeconds)) : 0L;
        return Math.Max(0L, accumulatedSeconds) + running;
    }

    /// <summary>Returns an error message or null when the manual range is acceptable.</summary>
    public static string? ValidateManualRange(DateTime startUtc, DateTime endUtc, DateTime nowUtc)
    {
        if (endUtc <= startUtc) return "The end time must be after the start time.";
        if ((endUtc - startUtc).TotalSeconds > MaxEntrySeconds) return "A single entry cannot exceed 24 hours.";
        if (endUtc > nowUtc.AddMinutes(5)) return "Time entries cannot end in the future.";
        return null;
    }

    public static long Duration(DateTime startUtc, DateTime endUtc) => Math.Max(0L, (long)Math.Floor((endUtc - startUtc).TotalSeconds));

    /// <summary>True when [aStart,aEnd) and [bStart,bEnd) overlap.</summary>
    public static bool Overlaps(DateTime aStart, DateTime aEnd, DateTime bStart, DateTime bEnd) => aStart < bEnd && bStart < aEnd;

    public static DateTime ToUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };
}
