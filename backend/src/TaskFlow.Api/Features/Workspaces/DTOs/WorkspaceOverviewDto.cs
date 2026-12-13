using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed record WorkspaceOverviewDto(
    WorkspaceDetailDto Workspace, WorkspaceCountsDto Counts, IReadOnlyList<ActivityDto> RecentActivity);
