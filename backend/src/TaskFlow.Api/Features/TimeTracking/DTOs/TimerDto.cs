using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed record TimerDto(
    Guid ProjectId, string ProjectName, Guid? TaskId, string? TaskTitle, string? Description, bool IsBillable,
    TimerStatus Status, DateTime StartedAt, DateTime? RunningSince, long AccumulatedSeconds, long ElapsedSeconds, DateTime ServerNow);
