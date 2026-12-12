using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

public sealed record ClientDetailDto(
    Guid Id, Guid WorkspaceId, string DisplayName, string? CompanyName, string? ContactEmail, string? Phone, string? Notes,
    ClientStatus Status, DateTime CreatedAt, DateTime UpdatedAt, bool CanManage,
    IReadOnlyList<ClientContactDto> Contacts, IReadOnlyList<ClientPortalUserDto> PortalUsers,
    IReadOnlyList<ClientProjectAccessDto> Projects, IReadOnlyList<ClientInvitationDto> PendingInvitations);
