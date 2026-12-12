using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.Notifications;

public interface INotificationService
{
    Task<PagedResult<NotificationDto>> ListAsync(NotificationListQuery query, CancellationToken ct);
    Task<UnreadCountDto> UnreadCountAsync(CancellationToken ct);
    Task<NotificationDto> MarkReadAsync(Guid id, CancellationToken ct);
    Task<int> MarkAllReadAsync(CancellationToken ct);
    Task DeleteAsync(Guid id, CancellationToken ct);
    Task<NotificationPreferencesDto> GetPreferencesAsync(CancellationToken ct);
    Task<NotificationPreferencesDto> UpdatePreferencesAsync(UpdateNotificationPreferencesRequest request, CancellationToken ct);
}
