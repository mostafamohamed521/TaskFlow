using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Clients;
using TaskFlow.Api.Features.Deliverables;

namespace TaskFlow.Api.Features.ClientPortal;

/// <summary>
/// Single source of truth for external (client) access: a user sees a project in the portal only if they are a
/// ClientUser of an ACTIVE client that has an ACTIVE grant on a non-archived project. Evaluated on every request,
/// so revocation is effective immediately. Grants never imply workspace membership.
/// </summary>
public interface IClientAccessService
{
    IQueryable<ClientProjectAccess> ActiveGrants(Guid userId);
    Task<Guid?> GetClientIdForProjectAsync(Guid projectId, Guid userId, CancellationToken ct);
    Task<IReadOnlyList<Guid>> ClientUserIdsForProjectAsync(Guid projectId, CancellationToken ct);
}
