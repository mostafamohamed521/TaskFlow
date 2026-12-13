using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;

namespace TaskFlow.Api.Features.Calendar;

public sealed class CalendarQuery : IValidatableObject
{
    [Required] public DateTime? From { get; set; }
    [Required] public DateTime? To { get; set; }
    public Guid? WorkspaceId { get; set; }
    public Guid? ProjectId { get; set; }
    public bool IncludeTasks { get; set; } = true;
    public bool IncludeProjects { get; set; } = true;
    public bool IncludeEvents { get; set; } = true;

    /// <summary>Only tasks assigned to me.</summary>
    public bool MineOnly { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (From is { } f && To is { } t)
        {
            if (t <= f) yield return new ValidationResult("'to' must be after 'from'.", [nameof(To)]);
            if ((t - f).TotalDays > 366) yield return new ValidationResult("The range cannot exceed 366 days.", [nameof(To)]);
        }
    }
}
