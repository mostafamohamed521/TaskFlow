using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed record WorkspaceDetailDto(
    Guid Id, string Name, string Slug, WorkspaceType Type, string? Description, string? IconUrl,
    string TimeZone, string Currency, bool IsArchived, DateTime? ArchivedAt,
    Guid OwnerId, string OwnerName, WorkspaceRole MyRole, IReadOnlyList<string> PermittedActions,
    DateTime CreatedAt, DateTime UpdatedAt, string RowVersion,
    bool RequireTwoFactorForAdmins = false);
