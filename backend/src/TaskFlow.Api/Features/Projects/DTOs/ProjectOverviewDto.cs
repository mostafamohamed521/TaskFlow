using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed record ProjectOverviewDto(
    ProjectDetailDto Project, int ProgressPercent, ProjectTaskStatsDto Tasks,
    IReadOnlyList<ProjectMemberDto> Members, IReadOnlyList<Workspaces.ActivityDto> RecentActivity,
    long TrackedSeconds, int DeliverableCount);
