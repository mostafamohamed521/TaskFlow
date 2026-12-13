using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed record ProjectDetailDto(
    Guid Id, Guid WorkspaceId, string WorkspaceName, string Name, string? Description,
    ProjectStatus Status, Priority Priority, ProjectVisibility Visibility,
    DateOnly? StartDate, DateOnly? DueDate, decimal? BudgetAmount, string Currency,
    bool IsArchived, DateTime? ArchivedAt, Guid CreatedById, string CreatedByName,
    ProjectPermission MyPermission, IReadOnlyList<string> PermittedActions,
    DateTime CreatedAt, DateTime UpdatedAt, string RowVersion);
