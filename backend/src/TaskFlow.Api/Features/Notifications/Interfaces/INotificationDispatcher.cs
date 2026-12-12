using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.Notifications;

/// <summary>
/// Queues notifications in the current unit of work (caller saves). Respects recipient preferences and never
/// notifies the acting user. Callers must only pass recipients that may open the referenced resource.
/// </summary>
public interface INotificationDispatcher
{
    Task NotifyAsync(IEnumerable<Guid> recipients, NotificationType type, string title, string body,
        string? resourceType, Guid? resourceId, CancellationToken ct, bool includeActor = false);
}
