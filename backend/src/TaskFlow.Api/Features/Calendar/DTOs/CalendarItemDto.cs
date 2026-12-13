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

/// <summary>
/// One calendar item. <c>id</c> is unique per source ("task:{id}", "project:{id}", "event:{id}") so the same
/// source never appears twice. All-day items use date-only semantics: <c>start</c>/<c>end</c> are UTC midnights, end exclusive.
/// </summary>
public sealed record CalendarItemDto(
    string Id, CalendarItemSource Source, Guid SourceId, string Title, DateTime Start, DateTime End, bool AllDay,
    Guid WorkspaceId, Guid? ProjectId, string? ProjectName, TaskItemStatus? TaskStatus, Priority? Priority,
    CalendarEventVisibility? Visibility, bool CanEdit);
