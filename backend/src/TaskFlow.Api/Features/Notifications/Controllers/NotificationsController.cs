using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.Notifications;

public sealed class NotificationsController(INotificationService service) : ApiControllerBase
{
    /// <summary>Current user's notifications, newest first.</summary>
    [HttpGet("notifications")]
    public async Task<ActionResult<ApiResponse<PagedResult<NotificationDto>>>> List([FromQuery] NotificationListQuery query, CancellationToken ct) =>
        Success(await service.ListAsync(query, ct));

    /// <summary>Badge count for the notification bell.</summary>
    [HttpGet("notifications/unread-count")]
    public async Task<ActionResult<ApiResponse<UnreadCountDto>>> UnreadCount(CancellationToken ct) =>
        Success(await service.UnreadCountAsync(ct));

    [HttpPatch("notifications/{id:guid}/read")]
    public async Task<ActionResult<ApiResponse<NotificationDto>>> MarkRead(Guid id, CancellationToken ct) =>
        Success(await service.MarkReadAsync(id, ct));

    [HttpPost("notifications/mark-all-read")]
    public async Task<ActionResult<ApiResponse<UnreadCountDto>>> MarkAllRead(CancellationToken ct)
    {
        var updated = await service.MarkAllReadAsync(ct);
        return Success(new UnreadCountDto(0), $"{updated} notification(s) marked as read.");
    }

    [HttpDelete("notifications/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, ct);
        return NoContent();
    }

    [HttpGet("users/me/notification-preferences")]
    public async Task<ActionResult<ApiResponse<NotificationPreferencesDto>>> GetPreferences(CancellationToken ct) =>
        Success(await service.GetPreferencesAsync(ct));

    [HttpPut("users/me/notification-preferences")]
    public async Task<ActionResult<ApiResponse<NotificationPreferencesDto>>> UpdatePreferences(UpdateNotificationPreferencesRequest request, CancellationToken ct) =>
        Success(await service.UpdatePreferencesAsync(request, ct), "Notification preferences saved.");
}
