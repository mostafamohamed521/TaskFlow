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

public sealed class CalendarController(ICalendarService calendar) : ApiControllerBase
{
    /// <summary>Unified feed: task due dates, project due dates and calendar events the caller may see (deduplicated by source).</summary>
    [HttpGet("calendar/events")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CalendarItemDto>>>> Items([FromQuery] CalendarQuery query, CancellationToken ct) =>
        Success(await calendar.GetItemsAsync(query, ct));

    [HttpGet("calendar/events/{id:guid}")]
    public async Task<ActionResult<ApiResponse<CalendarEventDto>>> Get(Guid id, CancellationToken ct) => Success(await calendar.GetEventAsync(id, ct));

    [HttpPost("calendar/events")]
    public async Task<ActionResult<ApiResponse<CalendarEventDto>>> Create(CreateCalendarEventRequest request, CancellationToken ct)
    {
        var dto = await calendar.CreateEventAsync(request, ct);
        return CreatedAt($"/api/v1/calendar/events/{dto.Id}", dto, "Event created.");
    }

    [HttpPatch("calendar/events/{id:guid}")]
    public async Task<ActionResult<ApiResponse<CalendarEventDto>>> Update(Guid id, UpdateCalendarEventRequest request, CancellationToken ct) =>
        Success(await calendar.UpdateEventAsync(id, request, ct), "Event updated.");

    [HttpDelete("calendar/events/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await calendar.DeleteEventAsync(id, ct);
        return NoContent();
    }
}
