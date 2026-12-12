using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.Notifications;

public sealed class NotificationService(TaskFlowDbContext db, ICurrentUser currentUser, TimeProvider clock) : INotificationService
{
    public Task<PagedResult<NotificationDto>> ListAsync(NotificationListQuery query, CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var q = db.Notifications.AsNoTracking().Where(n => n.UserId == userId);
        if (query.UnreadOnly == true) q = q.Where(n => !n.IsRead);
        if (query.Type is { } type) q = q.Where(n => n.Type == type);
        return q.OrderByDescending(n => n.CreatedAt).ThenByDescending(n => n.Id)
            .Select(n => new NotificationDto(n.Id, n.Type, n.Title, n.Body, n.ResourceType, n.ResourceId, n.IsRead, n.CreatedAt, n.ReadAt))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<UnreadCountDto> UnreadCountAsync(CancellationToken ct)
    {
        var userId = currentUser.UserId;
        return new UnreadCountDto(await db.Notifications.CountAsync(n => n.UserId == userId && !n.IsRead, ct));
    }

    public async Task<NotificationDto> MarkReadAsync(Guid id, CancellationToken ct)
    {
        var userId = currentUser.UserId;
        // Scoped by recipient: another user's notification id is indistinguishable from a missing one.
        var n = await db.Notifications.FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct)
                ?? throw new NotFoundException("Notification");
        if (!n.IsRead)
        {
            n.IsRead = true;
            n.ReadAt = clock.GetUtcNow().UtcDateTime;
            await db.SaveChangesAsync(ct);
        }
        return new NotificationDto(n.Id, n.Type, n.Title, n.Body, n.ResourceType, n.ResourceId, n.IsRead, n.CreatedAt, n.ReadAt);
    }

    public Task<int> MarkAllReadAsync(CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var now = clock.GetUtcNow().UtcDateTime;
        return db.Notifications.Where(n => n.UserId == userId && !n.IsRead)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true).SetProperty(n => n.ReadAt, now), ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var userId = currentUser.UserId;
        var deleted = await db.Notifications.Where(n => n.Id == id && n.UserId == userId).ExecuteDeleteAsync(ct);
        if (deleted == 0) throw new NotFoundException("Notification");
    }

    public async Task<NotificationPreferencesDto> GetPreferencesAsync(CancellationToken ct)
    {
        var p = await Users.UserPreferenceStore.GetOrCreateAsync(db, currentUser.UserId, ct);
        return ToDto(p);
    }

    public async Task<NotificationPreferencesDto> UpdatePreferencesAsync(UpdateNotificationPreferencesRequest r, CancellationToken ct)
    {
        var p = await Users.UserPreferenceStore.GetOrCreateAsync(db, currentUser.UserId, ct);
        p.NotifyTaskAssigned = r.NotifyTaskAssigned!.Value;
        p.NotifyTaskComments = r.NotifyTaskComments!.Value;
        p.NotifyInvitations = r.NotifyInvitations!.Value;
        p.NotifyDeliverables = r.NotifyDeliverables!.Value;
        p.NotifyProjectMembership = r.NotifyProjectMembership!.Value;
        await db.SaveChangesAsync(ct);
        return ToDto(p);
    }

    private static NotificationPreferencesDto ToDto(Users.UserPreference p) =>
        new(p.NotifyTaskAssigned, p.NotifyTaskComments, p.NotifyInvitations, p.NotifyDeliverables, p.NotifyProjectMembership);
}
