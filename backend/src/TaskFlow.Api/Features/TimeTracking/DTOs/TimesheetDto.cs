using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed record TimesheetDto(
    DateOnly From, DateOnly To, string TimeZone, Guid UserId, string UserName,
    long TotalSeconds, long BillableSeconds,
    IReadOnlyList<TimesheetDayDto> Days, IReadOnlyList<TimeBucketDto> ByProject, IReadOnlyList<TimeBucketDto> ByTask);
