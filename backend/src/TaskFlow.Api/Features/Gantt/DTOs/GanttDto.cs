using System.ComponentModel.DataAnnotations;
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

namespace TaskFlow.Api.Features.Gantt;

public sealed record GanttDto(
    Guid ProjectId, string ProjectName, DateOnly? ProjectStart, DateOnly? ProjectDue, int ProjectProgressPercent,
    DateOnly? RangeStart, DateOnly? RangeEnd, IReadOnlyList<GanttTaskDto> Tasks, IReadOnlyList<GanttLinkDto> Links,
    IReadOnlyList<GanttConflictDto> Conflicts, int UnscheduledTaskCount);
