using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Workspaces;

public interface IWorkspaceService
{
    Task<PagedResult<WorkspaceSummaryDto>> ListAsync(WorkspaceListQuery query, CancellationToken ct);
    Task<WorkspaceDetailDto> CreateAsync(CreateWorkspaceRequest request, CancellationToken ct);
    Task<WorkspaceDetailDto> GetAsync(Guid id, CancellationToken ct);
    Task<WorkspaceDetailDto> UpdateAsync(Guid id, UpdateWorkspaceRequest request, CancellationToken ct);
    Task<WorkspaceDetailDto> ArchiveAsync(Guid id, CancellationToken ct);
    Task<WorkspaceDetailDto> RestoreAsync(Guid id, CancellationToken ct);
    Task<WorkspaceOverviewDto> GetOverviewAsync(Guid id, CancellationToken ct);
    Task<PagedResult<ActivityDto>> GetActivityAsync(Guid id, PageQuery query, CancellationToken ct);
    Task<PagedResult<WorkspaceMemberDto>> ListMembersAsync(Guid id, MemberListQuery query, CancellationToken ct);
    Task<WorkspaceMemberDto> UpdateMemberRoleAsync(Guid id, Guid userId, UpdateMemberRoleRequest request, CancellationToken ct);
    Task RemoveMemberAsync(Guid id, Guid userId, CancellationToken ct);
    Task<WorkspaceDetailDto> TransferOwnershipAsync(Guid id, TransferOwnershipRequest request, CancellationToken ct);
    Task<WorkspaceDetailDto> UploadIconAsync(Guid id, IFormFile file, CancellationToken ct);
    Task DeleteIconAsync(Guid id, CancellationToken ct);
    Task<(Stream Stream, string ContentType)> GetIconAsync(Guid id, CancellationToken ct);
}
