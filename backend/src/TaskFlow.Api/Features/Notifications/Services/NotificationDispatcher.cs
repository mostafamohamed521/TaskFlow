using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Email;

namespace TaskFlow.Api.Features.Notifications;

public sealed class NotificationDispatcher(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    TimeProvider clock,
    IEmailService email,
    LinkBuilder links,
    ILogger<NotificationDispatcher> logger) : INotificationDispatcher
{
    public async Task NotifyAsync(IEnumerable<Guid> recipients, NotificationType type, string title, string body,
        string? resourceType, Guid? resourceId, CancellationToken ct, bool includeActor = false)
    {
        var actor = currentUser.UserIdOrNull;
        var ids = recipients.Distinct().Where(id => includeActor || id != actor).ToList();
        if (ids.Count == 0) return;

        var optedOut = await db.UserPreferences.AsNoTracking()
            .Where(p => ids.Contains(p.UserId))
            .Where(p =>
                (type == NotificationType.TaskAssigned && !p.NotifyTaskAssigned) ||
                (type == NotificationType.TaskComment && !p.NotifyTaskComments) ||
                ((type == NotificationType.WorkspaceInvitation || type == NotificationType.ClientInvitation) && !p.NotifyInvitations) ||
                ((type == NotificationType.DeliverablePublished || type == NotificationType.DeliverableReviewed ||
                  type == NotificationType.ChangeRequestOpened || type == NotificationType.ChangeRequestUpdated) && !p.NotifyDeliverables) ||
                (type == NotificationType.ProjectMembership && !p.NotifyProjectMembership))
            .Select(p => p.UserId)
            .ToListAsync(ct);

        var now = clock.GetUtcNow().UtcDateTime;
        var targets = ids.Except(optedOut).ToList();
        await MirrorToEmailAsync(targets, type, title, body, resourceId, ct);
        foreach (var id in targets)
        {
            db.Notifications.Add(new Notification
            {
                Id = Guid.CreateVersion7(),
                UserId = id,
                Type = type,
                Title = Truncate(title, 200),
                Body = Truncate(body, 1000),
                ResourceType = resourceType,
                ResourceId = resourceId,
                CreatedAt = now
            });
        }
    }

    /// <summary>
    /// Every in-app notification is also e-mailed (platform design) to recipients with a confirmed address.
    /// The outbox gives retries; an idempotency key stops duplicates. A mail failure never breaks the business action.
    /// </summary>
    private async Task MirrorToEmailAsync(List<Guid> userIds, NotificationType type, string title, string body, Guid? resourceId, CancellationToken ct)
    {
        // Invitations already have their own dedicated e-mail with the accept link.
        if (userIds.Count == 0 || type is NotificationType.WorkspaceInvitation or NotificationType.ClientInvitation) return;
        try
        {
            var recipients = await db.Users.AsNoTracking()
                .Where(u => userIds.Contains(u.Id) && u.EmailConfirmed && u.Email != null)
                .Select(u => new { u.Id, u.Email })
                .ToListAsync(ct);
            var languages = await db.UserPreferences.AsNoTracking()
                .Where(p => userIds.Contains(p.UserId))
                .Select(p => new { p.UserId, p.Language })
                .ToListAsync(ct);
            var stamp = clock.GetUtcNow().UtcDateTime.ToString("yyyyMMddHHmmss");
            foreach (var r in recipients)
            {
                var lang = languages.FirstOrDefault(l => l.UserId == r.Id)?.Language;
                var key = $"notif:{type}:{r.Id}:{resourceId?.ToString() ?? stamp}:{Math.Abs(title.GetHashCode())}";
                await email.SendAsync(EmailTemplates.Notification(r.Email!, Truncate(title, 200), Truncate(body, 1000), links.Overview(), lang, key), ct);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning("Notification e-mail mirroring failed: {ErrorType}", ex.GetType().Name);
        }
    }

    private static string Truncate(string s, int max) => s.Length <= max ? s : s[..max];
}
