using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.TimeTracking;

public interface ITimeTrackingService
{
    Task<ActiveTimerDto> GetActiveTimerAsync(CancellationToken ct);
    Task<TimerDto> StartAsync(StartTimerRequest request, CancellationToken ct);
    Task<TimerDto> PauseAsync(CancellationToken ct);
    Task<TimerDto> ResumeAsync(CancellationToken ct);
    Task<TimerDto> SwitchActiveAsync(SwitchTimerRequest request, CancellationToken ct);
    Task<StopTimerResultDto> StopAsync(CancellationToken ct);
    Task DiscardAsync(CancellationToken ct);

    Task<PagedResult<TimeEntryDto>> ListEntriesAsync(TimeEntryListQuery query, CancellationToken ct);
    Task<TimeEntryDto> GetEntryAsync(Guid id, CancellationToken ct);
    Task<TimeEntryDto> CreateEntryAsync(CreateTimeEntryRequest request, CancellationToken ct);
    Task<TimeEntryDto> UpdateEntryAsync(Guid id, UpdateTimeEntryRequest request, CancellationToken ct);
    Task DeleteEntryAsync(Guid id, CancellationToken ct);
    Task<TimesheetDto> GetTimesheetAsync(TimesheetQuery query, CancellationToken ct);
}
