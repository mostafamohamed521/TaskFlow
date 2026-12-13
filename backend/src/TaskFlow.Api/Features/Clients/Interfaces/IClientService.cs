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
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

public interface IClientService
{
    Task<PagedResult<ClientSummaryDto>> ListAsync(ClientListQuery query, CancellationToken ct);
    Task<ClientDetailDto> CreateAsync(CreateClientRequest request, CancellationToken ct);
    Task<ClientDetailDto> GetAsync(Guid id, CancellationToken ct);
    Task<ClientDetailDto> UpdateAsync(Guid id, UpdateClientRequest request, CancellationToken ct);

    Task<ClientContactDto> AddContactAsync(Guid id, ClientContactRequest request, CancellationToken ct);
    Task<ClientContactDto> UpdateContactAsync(Guid id, Guid contactId, ClientContactRequest request, CancellationToken ct);
    Task DeleteContactAsync(Guid id, Guid contactId, CancellationToken ct);

    Task<ClientInvitationDto> InviteAsync(Guid id, InviteClientUserRequest request, CancellationToken ct);
    Task RevokeInvitationAsync(Guid id, Guid invitationId, CancellationToken ct);
    Task<ClientInvitationPreviewDto> PreviewInvitationAsync(string token, CancellationToken ct);
    Task<AcceptClientInvitationResultDto> AcceptInvitationAsync(string token, CancellationToken ct);
    Task RejectInvitationAsync(string token, CancellationToken ct);
    Task RemovePortalUserAsync(Guid id, Guid userId, CancellationToken ct);

    Task<IReadOnlyList<ClientProjectAccessDto>> ListProjectAccessAsync(Guid id, CancellationToken ct);
    Task<ClientProjectAccessDto> GrantProjectAccessAsync(Guid id, Guid projectId, CancellationToken ct);
    Task RevokeProjectAccessAsync(Guid id, Guid projectId, CancellationToken ct);
}
