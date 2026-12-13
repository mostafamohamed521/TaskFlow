using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class CreateTaskRequest : IValidatableObject
{
    [Required, StringLength(200, MinimumLength = 1)] public string Title { get; set; } = string.Empty;
    [StringLength(8000)] public string? Description { get; set; }
    public Priority? Priority { get; set; }
    public TaskItemStatus? Status { get; set; }
    public Guid? ColumnId { get; set; }
    public Guid? MilestoneId { get; set; }
    public DateOnly? StartDate { get; set; }
    public DateOnly? DueDate { get; set; }
    [Range(0, 100_000)] public int? EstimateMinutes { get; set; }
    [MaxLength(20)] public List<Guid>? AssigneeIds { get; set; }
    [MaxLength(20)] public List<Guid>? LabelIds { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (StartDate is { } s && DueDate is { } d && d < s)
            yield return new ValidationResult("Due date cannot be before the start date.", [nameof(DueDate)]);
    }
}
