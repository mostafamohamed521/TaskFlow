using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;

namespace TaskFlow.Api.Features.Calendar;

public interface ICalendarService
{
    Task<IReadOnlyList<CalendarItemDto>> GetItemsAsync(CalendarQuery query, CancellationToken ct);
    Task<CalendarEventDto> GetEventAsync(Guid id, CancellationToken ct);
    Task<CalendarEventDto> CreateEventAsync(CreateCalendarEventRequest request, CancellationToken ct);
    Task<CalendarEventDto> UpdateEventAsync(Guid id, UpdateCalendarEventRequest request, CancellationToken ct);
    Task DeleteEventAsync(Guid id, CancellationToken ct);
}
