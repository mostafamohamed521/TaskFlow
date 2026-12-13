using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed class CreateProjectRequest : IValidatableObject
{
    [Required, StringLength(200, MinimumLength = 2)] public string Name { get; set; } = string.Empty;
    [StringLength(4000)] public string? Description { get; set; }
    public ProjectStatus? Status { get; set; }
    public Priority? Priority { get; set; }
    public ProjectVisibility? Visibility { get; set; }
    public DateOnly? StartDate { get; set; }
    public DateOnly? DueDate { get; set; }
    [Range(0, 999_999_999_999)] public decimal? BudgetAmount { get; set; }

    /// <summary>Optional initial members (workspace members only) added as Editors.</summary>
    [MaxLength(50)] public List<Guid>? MemberIds { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (StartDate is { } s && DueDate is { } d && d < s)
            yield return new ValidationResult("Due date cannot be before the start date.", [nameof(DueDate)]);
    }
}
