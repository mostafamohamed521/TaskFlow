using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;

namespace TaskFlow.Api.Common.Extensions;

public static class ConcurrencyExtensions
{
    public static string ToToken(this byte[] rowVersion) => Convert.ToBase64String(rowVersion);

    /// <summary>
    /// When the client sent the rowVersion it last read, make EF compare against it so a stale write
    /// raises DbUpdateConcurrencyException (→ 409). Absent token = last-writer-wins for that request.
    /// </summary>
    public static void ApplyClientRowVersion<T>(this DbContext db, T entity, string? token) where T : class, IHasRowVersion
    {
        if (string.IsNullOrWhiteSpace(token)) return;
        byte[] bytes;
        try { bytes = Convert.FromBase64String(token); }
        catch (FormatException) { throw new ValidationAppException("rowVersion", "Invalid rowVersion token."); }
        db.Entry(entity).Property(e => e.RowVersion).OriginalValue = bytes;
    }
}

public static class DateExtensions
{
    public static DateOnly TodayUtc(this TimeProvider clock) => DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
}
