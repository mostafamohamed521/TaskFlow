using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed record TimeBucketDto(Guid Id, string Name, long TotalSeconds, long BillableSeconds);
