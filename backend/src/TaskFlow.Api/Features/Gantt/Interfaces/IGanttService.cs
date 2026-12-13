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

public interface IGanttService
{
    Task<GanttDto> GetAsync(Guid projectId, CancellationToken ct);
    Task<IReadOnlyList<DependencyRefDto>> ListDependenciesAsync(Guid taskId, CancellationToken ct);
    Task<IReadOnlyList<DependencyRefDto>> AddDependencyAsync(Guid taskId, Guid dependsOnTaskId, CancellationToken ct);
    Task RemoveDependencyAsync(Guid taskId, Guid dependsOnTaskId, CancellationToken ct);
}
