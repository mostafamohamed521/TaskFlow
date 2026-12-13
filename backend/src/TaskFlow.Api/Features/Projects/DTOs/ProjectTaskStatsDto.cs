using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed record ProjectTaskStatsDto(
    int Total, int Open, int Completed, int Overdue, int DueThisWeek, int Unassigned, IReadOnlyList<StatusCountDto> ByStatus);
