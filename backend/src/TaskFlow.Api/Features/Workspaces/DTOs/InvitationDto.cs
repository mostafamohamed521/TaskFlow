using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed record InvitationDto(
    Guid Id, string Email, WorkspaceRole Role, InvitationStatus Status, DateTime ExpiresAt,
    DateTime CreatedAt, string InvitedByName, DateTime? LastSentAt, int SendCount);
