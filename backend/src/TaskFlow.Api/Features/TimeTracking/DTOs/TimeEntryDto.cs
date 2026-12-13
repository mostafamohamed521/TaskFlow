using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed record TimeEntryDto(
    Guid Id, Guid UserId, string UserName, Guid WorkspaceId, Guid ProjectId, string ProjectName, Guid? TaskId, string? TaskTitle,
    DateTime StartedAt, DateTime EndedAt, long DurationSeconds, string? Description, bool IsBillable, TimeEntrySource Source,
    DateTime CreatedAt, DateTime UpdatedAt, bool CanEdit);
