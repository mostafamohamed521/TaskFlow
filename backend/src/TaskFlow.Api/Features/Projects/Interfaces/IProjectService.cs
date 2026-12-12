using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public interface IProjectService
{
    Task<PagedResult<ProjectSummaryDto>> ListAsync(ProjectListQuery query, CancellationToken ct);
    Task<ProjectDetailDto> CreateAsync(Guid workspaceId, CreateProjectRequest request, CancellationToken ct);
    Task<ProjectDetailDto> GetAsync(Guid id, CancellationToken ct);
    Task<ProjectDetailDto> UpdateAsync(Guid id, UpdateProjectRequest request, CancellationToken ct);
    Task<ProjectDetailDto> ArchiveAsync(Guid id, CancellationToken ct);
    Task<ProjectDetailDto> RestoreAsync(Guid id, CancellationToken ct);
    Task<ProjectOverviewDto> GetOverviewAsync(Guid id, CancellationToken ct);
    Task<PagedResult<ActivityDto>> GetActivityAsync(Guid id, PageQuery query, CancellationToken ct);
    Task<IReadOnlyList<ProjectMemberDto>> ListMembersAsync(Guid id, CancellationToken ct);
    Task<ProjectMemberDto> AddMemberAsync(Guid id, AddProjectMemberRequest request, CancellationToken ct);
    Task<ProjectMemberDto> UpdateMemberAsync(Guid id, Guid userId, UpdateProjectMemberRequest request, CancellationToken ct);
    Task RemoveMemberAsync(Guid id, Guid userId, CancellationToken ct);
}
