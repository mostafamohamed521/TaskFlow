using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

/// <summary>PATCH semantics: null = unchanged; use the clear* flags to null a date/budget.</summary>
public sealed class UpdateProjectRequest
{
    [StringLength(200, MinimumLength = 2)] public string? Name { get; set; }
    [StringLength(4000)] public string? Description { get; set; }
    public ProjectStatus? Status { get; set; }
    public Priority? Priority { get; set; }
    public ProjectVisibility? Visibility { get; set; }
    public DateOnly? StartDate { get; set; }
    public DateOnly? DueDate { get; set; }
    public bool ClearStartDate { get; set; }
    public bool ClearDueDate { get; set; }
    [Range(0, 999_999_999_999)] public decimal? BudgetAmount { get; set; }
    public bool ClearBudget { get; set; }
    public string? RowVersion { get; set; }
}
