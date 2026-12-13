using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Email;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Auth;
using TaskFlow.Api.Common.Validation;

namespace TaskFlow.Api.Features.Users;

public sealed class UpdatePreferencesRequest : IValidatableObject
{
    [Required, StringLength(64)] public string TimeZone { get; set; } = "UTC";
    [Required, RegularExpression("^[A-Z]{3}$", ErrorMessage = "Currency must be an ISO 4217 code such as EGP.")] public string Currency { get; set; } = "USD";
    [Required, RegularExpression("^[a-z]{2}(-[A-Z]{2})?$")] public string Language { get; set; } = "en";
    [Required] public ThemePreference? Theme { get; set; }
    [Required] public DayOfWeek? WeekStartsOn { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!TimeZoneValidator.IsValid(TimeZone))
            yield return new ValidationResult("Unknown IANA time zone (e.g. Africa/Cairo).", [nameof(TimeZone)]);
    }
}
