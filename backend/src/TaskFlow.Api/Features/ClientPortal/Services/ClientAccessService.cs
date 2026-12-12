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

public sealed class ClientAccessService(TaskFlowDbContext db) : IClientAccessService
{
    public IQueryable<ClientProjectAccess> ActiveGrants(Guid userId) =>
        db.ClientProjectAccesses.AsNoTracking().Where(a =>
            a.Status == ClientAccessStatus.Active &&
            a.Client!.Status == ClientStatus.Active &&
            !a.Project!.IsArchived &&
            db.ClientUsers.Any(cu => cu.ClientId == a.ClientId && cu.UserId == userId));

    public Task<Guid?> GetClientIdForProjectAsync(Guid projectId, Guid userId, CancellationToken ct) =>
        ActiveGrants(userId).Where(a => a.ProjectId == projectId).OrderBy(a => a.GrantedAt).Select(a => (Guid?)a.ClientId).FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<Guid>> ClientUserIdsForProjectAsync(Guid projectId, CancellationToken ct) =>
        await db.ClientUsers.AsNoTracking()
            .Where(cu => cu.Client!.Status == ClientStatus.Active &&
                         db.ClientProjectAccesses.Any(a => a.ClientId == cu.ClientId && a.ProjectId == projectId && a.Status == ClientAccessStatus.Active))
            .Select(cu => cu.UserId).Distinct().ToListAsync(ct);
}
