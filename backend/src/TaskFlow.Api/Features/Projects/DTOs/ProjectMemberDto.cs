using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed record ProjectMemberDto(
    Guid UserId, string FullName, string Email, string? AvatarUrl,
    ProjectAccessLevel AccessLevel, WorkspaceRole WorkspaceRole, DateTime AddedAt);
