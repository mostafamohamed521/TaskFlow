using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed record InvitationPreviewDto(
    Guid WorkspaceId, string WorkspaceName, WorkspaceType WorkspaceType, WorkspaceRole Role,
    string InvitedByName, string EmailMasked, InvitationStatus Status, DateTime ExpiresAt);
