using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed record TimesheetDayDto(DateOnly Date, long TotalSeconds, long BillableSeconds, int EntryCount);
