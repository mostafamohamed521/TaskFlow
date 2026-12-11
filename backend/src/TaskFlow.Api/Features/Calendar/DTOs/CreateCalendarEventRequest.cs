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

public sealed class CreateCalendarEventRequest : IValidatableObject
{
    [Required] public Guid? WorkspaceId { get; set; }
    public Guid? ProjectId { get; set; }
    [Required, StringLength(200, MinimumLength = 1)] public string Title { get; set; } = string.Empty;
    [StringLength(4000)] public string? Description { get; set; }
    [StringLength(300)] public string? Location { get; set; }
    [Required] public DateTime? StartAt { get; set; }
    [Required] public DateTime? EndAt { get; set; }
    public bool AllDay { get; set; }
    public CalendarEventVisibility Visibility { get; set; } = CalendarEventVisibility.Workspace;

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (StartAt is { } s && EndAt is { } e)
        {
            if (e < s) yield return new ValidationResult("The end must not be before the start.", [nameof(EndAt)]);
            if ((e - s).TotalDays > 60) yield return new ValidationResult("An event cannot last more than 60 days.", [nameof(EndAt)]);
        }
    }
}
