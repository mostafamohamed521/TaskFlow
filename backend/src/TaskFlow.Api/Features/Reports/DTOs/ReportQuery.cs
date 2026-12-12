using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;

namespace TaskFlow.Api.Features.Reports;

public class ReportQuery : IValidatableObject
{
    [Required] public Guid? WorkspaceId { get; set; }

    /// <summary>Inclusive UTC date. Default: 29 days before <c>to</c>.</summary>
    public DateOnly? From { get; set; }

    /// <summary>Inclusive UTC date. Default: today (UTC).</summary>
    public DateOnly? To { get; set; }
    public Guid? ProjectId { get; set; }

    /// <summary>Filter to one member (Owner/Admin may pass any member; others only themselves).</summary>
    public Guid? UserId { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (From is { } f && To is { } t)
        {
            if (t < f) yield return new ValidationResult("'to' must be on or after 'from'.", [nameof(To)]);
            if (t.DayNumber - f.DayNumber > 365) yield return new ValidationResult("The range cannot exceed 366 days.", [nameof(To)]);
        }
    }
}
