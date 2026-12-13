using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed record ActivityDto(
    Guid Id, string ActionType, string Summary, Guid ActorId, string ActorName,
    Guid? ProjectId, Guid? TaskId, DateTime CreatedAt);
