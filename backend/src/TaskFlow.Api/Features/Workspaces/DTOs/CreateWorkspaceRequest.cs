using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;
using TaskFlow.Api.Common.Validation;

namespace TaskFlow.Api.Features.Workspaces;

public sealed class CreateWorkspaceRequest : IValidatableObject
{
    [Required, StringLength(100, MinimumLength = 2)] public string Name { get; set; } = string.Empty;
    public WorkspaceType? Type { get; set; }
    [StringLength(1000)] public string? Description { get; set; }
    [StringLength(64)] public string? TimeZone { get; set; }
    [RegularExpression("^[A-Z]{3}$", ErrorMessage = "Currency must be an ISO 4217 code such as EGP.")] public string? Currency { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (TimeZone is not null && !TimeZoneValidator.IsValid(TimeZone))
            yield return new ValidationResult("Unknown IANA time zone (e.g. Africa/Cairo).", [nameof(TimeZone)]);
    }
}
