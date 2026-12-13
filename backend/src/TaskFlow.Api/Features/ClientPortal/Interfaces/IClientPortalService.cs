using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Clients;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.ClientPortal;

public interface IClientPortalService
{
    Task<IReadOnlyList<PortalProjectDto>> ListProjectsAsync(CancellationToken ct);
    Task<PortalProjectDetailDto> GetProjectAsync(Guid projectId, CancellationToken ct);
    Task<IReadOnlyList<MilestoneDto>> ListProjectMilestonesAsync(Guid projectId, CancellationToken ct);
    Task<PagedResult<ActivityDto>> ListActivityAsync(Guid? projectId, PageQuery query, CancellationToken ct);
}
