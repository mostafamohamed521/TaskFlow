using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed record ProjectSummaryDto(
    Guid Id, Guid WorkspaceId, string WorkspaceName, string Name, string? Description,
    ProjectStatus Status, Priority Priority, ProjectVisibility Visibility,
    DateOnly? StartDate, DateOnly? DueDate, bool IsArchived,
    int TaskCount, int CompletedTaskCount, int ProgressPercent, int MemberCount,
    DateTime CreatedAt, DateTime UpdatedAt);
