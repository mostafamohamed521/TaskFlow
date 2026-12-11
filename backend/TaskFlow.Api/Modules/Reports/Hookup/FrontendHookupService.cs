using TaskFlow.Api.Domain;
using TaskFlow.Api.Modules.TimeTracking.Domain;

namespace TaskFlow.Api.Modules.Reports.Hookup;

public sealed class FrontendHookupService : IFrontendHookupService
{
    private readonly IReportAggregationService _reportAggregationService;

    public FrontendHookupService(IReportAggregationService? reportAggregationService = null)
    {
        _reportAggregationService = reportAggregationService ?? new ReportAggregationService();
    }

    public Task<UiStateEnvelope<PersistedTimerStateDto>> GetPersistedTimerAsync(
        ReportAccessContext access,
        TimerSessionSnapshot? activeSession,
        DateTimeOffset asOfUtc,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(access);

        if (access.RequesterUserId == Guid.Empty || access.WorkspaceId == Guid.Empty)
        {
            return Task.FromResult(new UiStateEnvelope<PersistedTimerStateDto>
            {
                State = UiViewStateKind.Forbidden,
                Code = "FORBIDDEN_SCOPE",
                Message = "Authentication and workspace scope are required."
            });
        }

        if (activeSession is null)
        {
            return Task.FromResult(new UiStateEnvelope<PersistedTimerStateDto>
            {
                State = UiViewStateKind.Empty,
                Code = "NO_ACTIVE_TIMER",
                Message = "No persisted timer session found."
            });
        }

        if (!access.IsWorkspaceManagerOrAdmin && activeSession.UserId != access.RequesterUserId)
        {
            return Task.FromResult(new UiStateEnvelope<PersistedTimerStateDto>
            {
                State = UiViewStateKind.Forbidden,
                Code = "FORBIDDEN_TIMER_OWNER",
                Message = "Caller is not authorized to view another user's timer."
            });
        }

        int elapsedSeconds = (int)Math.Max(
            0,
            TimerPauseAccountingRules.CalculateActiveDuration(activeSession, asOfUtc).TotalSeconds);

        return Task.FromResult(new UiStateEnvelope<PersistedTimerStateDto>
        {
            State = UiViewStateKind.Ready,
            Code = "TIMER_PERSISTED",
            Data = new PersistedTimerStateDto
            {
                SessionId = activeSession.SessionId,
                UserId = activeSession.UserId,
                WorkspaceId = access.WorkspaceId,
                ProjectId = activeSession.ProjectId,
                TaskId = null,
                Status = activeSession.Status.ToString(),
                StartedAtUtc = activeSession.StartedAtUtc,
                AccumulatedSeconds = elapsedSeconds,
                IsPersistedAcrossRefresh = true
            }
        });
    }

    public Task<UiStateEnvelope<CalendarDragUpdateResult>> RescheduleCalendarEventAsync(
        ReportAccessContext access,
        CalendarDragUpdateRequest request,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(access);
        ArgumentNullException.ThrowIfNull(request);

        if (access.RequesterUserId == Guid.Empty || access.WorkspaceId == Guid.Empty || request.WorkspaceId != access.WorkspaceId)
        {
            return Task.FromResult(new UiStateEnvelope<CalendarDragUpdateResult>
            {
                State = UiViewStateKind.Forbidden,
                Code = "FORBIDDEN_WORKSPACE",
                Message = "Workspace access denied."
            });
        }

        if (!access.AccessibleProjectIds.Contains(request.ProjectId))
        {
            return Task.FromResult(new UiStateEnvelope<CalendarDragUpdateResult>
            {
                State = UiViewStateKind.Forbidden,
                Code = "FORBIDDEN_PROJECT",
                Message = "Project is outside caller scope."
            });
        }

        if (request.EventId == Guid.Empty || request.NewEndsAtUtc <= request.NewStartsAtUtc)
        {
            throw new DomainRuleViolationException("Invalid calendar event ID or end time must exceed start time.");
        }

        double hours = Math.Round((request.NewEndsAtUtc - request.NewStartsAtUtc).TotalHours, 2);

        return Task.FromResult(new UiStateEnvelope<CalendarDragUpdateResult>
        {
            State = UiViewStateKind.Ready,
            Code = "CALENDAR_EVENT_UPDATED",
            Data = new CalendarDragUpdateResult
            {
                EventId = request.EventId,
                StartsAtUtc = request.NewStartsAtUtc.ToUniversalTime(),
                EndsAtUtc = request.NewEndsAtUtc.ToUniversalTime(),
                DurationHours = hours,
                Status = "Updated"
            }
        });
    }

    public Task<UiStateEnvelope<IReadOnlyList<GanttFilteredItemDto>>> FilterGanttItemsAsync(
        ReportAccessContext access,
        GanttFilterRequest request,
        IEnumerable<GanttFilteredItemDto> items,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(access);
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(items);

        if (access.RequesterUserId == Guid.Empty || access.WorkspaceId == Guid.Empty || request.WorkspaceId != access.WorkspaceId)
        {
            return Task.FromResult(new UiStateEnvelope<IReadOnlyList<GanttFilteredItemDto>>
            {
                State = UiViewStateKind.Forbidden,
                Code = "FORBIDDEN_WORKSPACE",
                Message = "Workspace access denied."
            });
        }

        if (!access.AccessibleProjectIds.Contains(request.ProjectId))
        {
            return Task.FromResult(new UiStateEnvelope<IReadOnlyList<GanttFilteredItemDto>>
            {
                State = UiViewStateKind.Forbidden,
                Code = "FORBIDDEN_PROJECT",
                Message = "Project is outside caller scope."
            });
        }

        List<GanttFilteredItemDto> filtered = items
            .Where(i => !request.OnlyMilestones || string.Equals(i.Kind, "Milestone", StringComparison.OrdinalIgnoreCase))
            .Where(i => string.IsNullOrWhiteSpace(request.StatusFilter) ||
                        string.Equals(i.Status, request.StatusFilter, StringComparison.OrdinalIgnoreCase))
            .Where(i => !request.AssigneeUserId.HasValue || i.AssigneeUserId == request.AssigneeUserId.Value)
            .ToList();

        if (filtered.Count == 0)
        {
            return Task.FromResult(new UiStateEnvelope<IReadOnlyList<GanttFilteredItemDto>>
            {
                State = UiViewStateKind.Empty,
                Code = "NO_GANTT_MATCHES",
                Message = "No Gantt items matched the selected filters.",
                Data = []
            });
        }

        return Task.FromResult(new UiStateEnvelope<IReadOnlyList<GanttFilteredItemDto>>
        {
            State = UiViewStateKind.Ready,
            Code = "GANTT_FILTERED",
            Data = filtered
        });
    }

    public async Task<UiStateEnvelope<ReportChartJsonDto>> BuildReportChartAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(access);
        ArgumentNullException.ThrowIfNull(range);
        ArgumentNullException.ThrowIfNull(batch);

        if (access.RequesterUserId == Guid.Empty || access.WorkspaceId == Guid.Empty)
        {
            return new UiStateEnvelope<ReportChartJsonDto>
            {
                State = UiViewStateKind.Forbidden,
                Code = "FORBIDDEN_SCOPE",
                Message = "Workspace access denied."
            };
        }

        OverviewReportDto overview = await _reportAggregationService.GetOverviewAsync(access, range, batch, cancellationToken);
        ProductivitySummaryDto productivity = await _reportAggregationService.GetProductivityAsync(access, range, batch, cancellationToken);

        List<ReportChartSeriesDto> series =
        [
            new() { Key = "totalTrackedHours", Label = "Total Tracked Hours", Value = overview.TotalTrackedHours },
            new() { Key = "completionRatePercent", Label = "Completion Rate %", Value = overview.CompletionRatePercent },
            new() { Key = "billableSharePercent", Label = "Billable Share %", Value = productivity.BillableSharePercent }
        ];

        bool allZero = series.All(s => s.Value == 0.0);

        return new UiStateEnvelope<ReportChartJsonDto>
        {
            State = allZero ? UiViewStateKind.Empty : UiViewStateKind.Ready,
            Code = allZero ? "EMPTY_REPORT_METRICS" : "REPORT_CHART_READY",
            Data = new ReportChartJsonDto
            {
                ChartType = "bar",
                CurrencyOrUnit = "mixed",
                Series = series
            }
        };
    }

    public async Task<UiStateEnvelope<DemoWorkflowSummaryDto>> RunDemoFlowAsync(
        ReportAccessContext access,
        Guid taskId,
        Guid projectId,
        DateTimeOffset startedAtUtc,
        DateTimeOffset stoppedAtUtc,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(access);

        if (access.RequesterUserId == Guid.Empty || access.WorkspaceId == Guid.Empty)
        {
            return new UiStateEnvelope<DemoWorkflowSummaryDto>
            {
                State = UiViewStateKind.Forbidden,
                Code = "FORBIDDEN_SCOPE",
                Message = "Workspace access denied."
            };
        }

        if (!access.AccessibleProjectIds.Contains(projectId))
        {
            return new UiStateEnvelope<DemoWorkflowSummaryDto>
            {
                State = UiViewStateKind.Forbidden,
                Code = "FORBIDDEN_PROJECT",
                Message = "Project is outside caller scope."
            };
        }

        if (taskId == Guid.Empty || stoppedAtUtc <= startedAtUtc)
        {
            throw new DomainRuleViolationException("Task ID is required and stop time must exceed start time.");
        }

        TimerSessionSnapshot session = new()
        {
            SessionId = Guid.NewGuid(),
            UserId = access.RequesterUserId,
            ProjectId = projectId,
            StartedAtUtc = startedAtUtc,
            StoppedAtUtc = stoppedAtUtc,
            Status = TimerSessionStatus.Stopped
        };

        UiStateEnvelope<PersistedTimerStateDto> timerEnvelope = await GetPersistedTimerAsync(
            access, session, stoppedAtUtc, cancellationToken);

        double hours = Math.Round((stoppedAtUtc - startedAtUtc).TotalHours, 2);

        ReportQueryRange range = new()
        {
            FromUtc = startedAtUtc.AddHours(-1),
            ToUtc = stoppedAtUtc.AddHours(1),
            Page = 1,
            PageSize = 25
        };

        ReportInputBatch batch = new()
        {
            Tasks = [],
            TimeEntries =
            [
                new ReportTimeEntrySlice
                {
                    EntryId = Guid.NewGuid(),
                    UserId = access.RequesterUserId,
                    ProjectId = projectId,
                    StartedAtUtc = startedAtUtc,
                    EndedAtUtc = stoppedAtUtc,
                    IsBillable = true
                }
            ]
        };

        UiStateEnvelope<ReportChartJsonDto> chartEnvelope = await BuildReportChartAsync(
            access, range, batch, cancellationToken);

        return new UiStateEnvelope<DemoWorkflowSummaryDto>
        {
            State = UiViewStateKind.Ready,
            Code = "DEMO_FLOW_COMPLETED",
            Data = new DemoWorkflowSummaryDto
            {
                TaskId = taskId,
                TimerState = timerEnvelope.Data!,
                TimesheetHours = hours,
                ReportChart = chartEnvelope.Data!
            }
        };
    }
}