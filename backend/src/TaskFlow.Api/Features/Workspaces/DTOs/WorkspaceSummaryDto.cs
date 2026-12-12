using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed record WorkspaceSummaryDto(
    Guid Id, string Name, string Slug, WorkspaceType Type, string? Description, string? IconUrl,
    string TimeZone, string Currency, bool IsArchived, WorkspaceRole MyRole,
    int MemberCount, int ProjectCount, DateTime CreatedAt, DateTime UpdatedAt);
