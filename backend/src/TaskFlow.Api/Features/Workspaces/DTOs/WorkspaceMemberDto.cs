using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed record WorkspaceMemberDto(
    Guid UserId, string FullName, string Email, string? AvatarUrl, WorkspaceRole Role, DateTime JoinedAt, bool IsOwner);
