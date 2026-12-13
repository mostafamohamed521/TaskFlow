using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed class CreateTimeEntryRequest : IValidatableObject
{
    [Required] public Guid? ProjectId { get; set; }
    public Guid? TaskId { get; set; }
    [Required] public DateTime? StartedAt { get; set; }
    [Required] public DateTime? EndedAt { get; set; }
    [StringLength(1000)] public string? Description { get; set; }
    public bool IsBillable { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (StartedAt is { } s && EndedAt is { } e)
        {
            var error = TimerMath.ValidateManualRange(s, e, DateTime.UtcNow);
            if (error is not null) yield return new ValidationResult(error, [nameof(EndedAt)]);
        }
    }
}
