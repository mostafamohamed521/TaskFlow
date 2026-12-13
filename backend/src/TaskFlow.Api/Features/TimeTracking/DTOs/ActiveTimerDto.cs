using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

/// <summary><c>Active</c> is null when the user has no running or paused timer.</summary>
public sealed record ActiveTimerDto(TimerDto? Active);
