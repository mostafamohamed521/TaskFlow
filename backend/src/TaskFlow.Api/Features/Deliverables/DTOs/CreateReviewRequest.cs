using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

public sealed class CreateReviewRequest : IValidatableObject
{
    [Required] public Guid? VersionId { get; set; }
    [Required] public ReviewDecision? Decision { get; set; }
    [StringLength(5000)] public string? Comment { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Decision == ReviewDecision.ChangesRequested && string.IsNullOrWhiteSpace(Comment))
            yield return new ValidationResult("Describe the requested changes.", [nameof(Comment)]);
    }
}
