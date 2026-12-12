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

public sealed record GanttTaskDto(
    Guid Id, string Title, TaskItemStatus Status, Priority Priority, DateOnly? Start, DateOnly? End, bool IsMilestone,
    int ProgressPercent, IReadOnlyList<UserRefDto> Assignees, IReadOnlyList<Guid> DependsOn);
