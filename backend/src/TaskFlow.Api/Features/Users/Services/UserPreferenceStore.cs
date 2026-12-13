using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Email;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Auth;

namespace TaskFlow.Api.Features.Users;

public static class UserPreferenceStore
{
    /// <summary>Returns the tracked preference row, creating it on first access.</summary>
    public static async Task<UserPreference> GetOrCreateAsync(TaskFlowDbContext db, Guid userId, CancellationToken ct)
    {
        var pref = await db.UserPreferences.FirstOrDefaultAsync(p => p.UserId == userId, ct);
        if (pref is not null) return pref;
        pref = new UserPreference { Id = Guid.CreateVersion7(), UserId = userId };
        db.UserPreferences.Add(pref);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (DbExceptionClassifier.IsUniqueViolation(ex))
        {
            db.Entry(pref).State = EntityState.Detached;
            pref = await db.UserPreferences.FirstAsync(p => p.UserId == userId, ct);
        }
        return pref;
    }
}
