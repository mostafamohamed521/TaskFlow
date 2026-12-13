using Microsoft.AspNetCore.Mvc;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed class TimeTrackingController(ITimeTrackingService time) : ApiControllerBase
{
    /// <summary>Current user's running/paused timer (survives page reloads); <c>data.active</c> is null when none.</summary>
    [HttpGet("timers/active")]
    public async Task<ActionResult<ApiResponse<ActiveTimerDto>>> Active(CancellationToken ct) => Success(await time.GetActiveTimerAsync(ct));

    /// <summary>409 <c>timer_already_running</c> if one exists (enforced by the database, also under concurrency).</summary>
    [HttpPost("timers/start")]
    public async Task<ActionResult<ApiResponse<TimerDto>>> Start(StartTimerRequest request, CancellationToken ct) =>
        Success(await time.StartAsync(request, ct), "Timer started.");

    [HttpPost("timers/pause")]
    public async Task<ActionResult<ApiResponse<TimerDto>>> Pause(CancellationToken ct) => Success(await time.PauseAsync(ct), "Timer paused.");

    [HttpPost("timers/resume")]
    public async Task<ActionResult<ApiResponse<TimerDto>>> Resume(CancellationToken ct) => Success(await time.ResumeAsync(ct), "Timer resumed.");

    [HttpPatch("timers/active")]
    public async Task<ActionResult<ApiResponse<TimerDto>>> SwitchActive(SwitchTimerRequest request, CancellationToken ct) =>
        Success(await time.SwitchActiveAsync(request, ct), "Active timer updated.");

    /// <summary>Stops the timer and creates a time entry. A repeated stop returns 409 <c>no_active_timer</c>.</summary>
    [HttpPost("timers/stop")]
    public async Task<ActionResult<ApiResponse<StopTimerResultDto>>> Stop(CancellationToken ct) => Success(await time.StopAsync(ct), "Timer stopped.");

    /// <summary>Discards the active timer without recording time.</summary>
    [HttpDelete("timers/active")]
    public async Task<IActionResult> Discard(CancellationToken ct)
    {
        await time.DiscardAsync(ct);
        return NoContent();
    }

    [HttpGet("time-entries")]
    public async Task<ActionResult<ApiResponse<PagedResult<TimeEntryDto>>>> List([FromQuery] TimeEntryListQuery query, CancellationToken ct) =>
        Success(await time.ListEntriesAsync(query, ct));

    [HttpPost("time-entries")]
    public async Task<ActionResult<ApiResponse<TimeEntryDto>>> Create(CreateTimeEntryRequest request, CancellationToken ct)
    {
        var dto = await time.CreateEntryAsync(request, ct);
        return CreatedAt($"/api/v1/time-entries/{dto.Id}", dto, "Time entry created.");
    }

    [HttpGet("time-entries/{id:guid}")]
    public async Task<ActionResult<ApiResponse<TimeEntryDto>>> Get(Guid id, CancellationToken ct) => Success(await time.GetEntryAsync(id, ct));

    [HttpPatch("time-entries/{id:guid}")]
    public async Task<ActionResult<ApiResponse<TimeEntryDto>>> Update(Guid id, UpdateTimeEntryRequest request, CancellationToken ct) =>
        Success(await time.UpdateEntryAsync(id, request, ct), "Time entry updated.");

    [HttpDelete("time-entries/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await time.DeleteEntryAsync(id, ct);
        return NoContent();
    }

    /// <summary>Daily/weekly timesheet with per-day, per-project and per-task totals.</summary>
    [HttpGet("timesheets")]
    public async Task<ActionResult<ApiResponse<TimesheetDto>>> Timesheet([FromQuery] TimesheetQuery query, CancellationToken ct) =>
        Success(await time.GetTimesheetAsync(query, ct));
}
