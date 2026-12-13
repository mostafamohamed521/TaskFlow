using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed record MyInvitationDto(
    Guid Id, Guid WorkspaceId, string WorkspaceName, WorkspaceRole Role, string InvitedByName, DateTime ExpiresAt);
