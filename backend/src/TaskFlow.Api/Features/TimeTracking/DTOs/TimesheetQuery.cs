using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Validation;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed class TimesheetQuery : IValidatableObject
{
    [Required] public DateOnly? From { get; set; }
    [Required] public DateOnly? To { get; set; }

    /// <summary>IANA zone used to bucket entries into days (default UTC). Conversion happens only at this boundary.</summary>
    [StringLength(64)] public string? TimeZone { get; set; }
    public Guid? WorkspaceId { get; set; }
    public Guid? ProjectId { get; set; }

    /// <summary>Another member's timesheet (workspace Owner/Admin only; requires workspaceId).</summary>
    public Guid? UserId { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (From is { } f && To is { } t)
        {
            if (t < f) yield return new ValidationResult("'to' must be on or after 'from'.", [nameof(To)]);
            if (t.DayNumber - f.DayNumber > 92) yield return new ValidationResult("The range cannot exceed 93 days.", [nameof(To)]);
        }
        if (TimeZone is not null && !TimeZoneValidator.IsValid(TimeZone))
            yield return new ValidationResult("Unknown IANA time zone.", [nameof(TimeZone)]);
    }
}
