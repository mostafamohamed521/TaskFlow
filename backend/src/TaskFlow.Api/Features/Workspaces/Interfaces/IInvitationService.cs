using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Email;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Workspaces;

public interface IInvitationService
{
    Task<InvitationDto> CreateAsync(Guid workspaceId, CreateInvitationRequest request, CancellationToken ct);
    Task<PagedResult<InvitationDto>> ListAsync(Guid workspaceId, InvitationListQuery query, CancellationToken ct);
    Task<InvitationDto> ResendAsync(Guid workspaceId, Guid invitationId, CancellationToken ct);
    Task RevokeAsync(Guid workspaceId, Guid invitationId, CancellationToken ct);
    Task<InvitationPreviewDto> PreviewAsync(string token, CancellationToken ct);
    Task<AcceptInvitationResultDto> AcceptAsync(string token, CancellationToken ct);
    Task RejectAsync(string token, CancellationToken ct);
    Task<IReadOnlyList<MyInvitationDto>> ListMineAsync(CancellationToken ct);
    Task<AcceptInvitationResultDto> AcceptMineAsync(Guid invitationId, CancellationToken ct);
    Task RejectMineAsync(Guid invitationId, CancellationToken ct);
}
