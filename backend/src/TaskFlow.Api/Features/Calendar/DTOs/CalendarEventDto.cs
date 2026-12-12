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

public sealed record CalendarEventDto(
    Guid Id, Guid WorkspaceId, Guid? ProjectId, string Title, string? Description, string? Location,
    DateTime StartAt, DateTime EndAt, bool AllDay, CalendarEventVisibility Visibility, Guid CreatedById, string CreatedByName,
    DateTime CreatedAt, DateTime UpdatedAt, bool CanEdit);
