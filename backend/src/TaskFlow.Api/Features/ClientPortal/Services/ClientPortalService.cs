using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Clients;
using TaskFlow.Api.Features.Deliverables;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.ClientPortal;

public sealed class ClientPortalService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IClientAccessService clientAccess,
    IDeliverableService deliverables) : IClientPortalService
{
    private static readonly string[] ClientVisibleActivityTypes =
    [
        ActivityTypes.DeliverablePublished,
        ActivityTypes.DeliverableReviewed,
        ActivityTypes.ClientAccessGranted
    ];

    public async Task<IReadOnlyList<PortalProjectDto>> ListProjectsAsync(CancellationToken ct)
    {
        var me = currentUser.UserId;
        return await clientAccess.ActiveGrants(me)
            .OrderBy(a => a.Project!.Name).ThenBy(a => a.Id)
            .Select(a => new PortalProjectDto(a.ProjectId, a.Project!.Name, a.Project.Description, a.Project.Status, a.Project.StartDate, a.Project.DueDate,
                a.ClientId, a.Client!.DisplayName, a.Project.Workspace!.Name,
                db.Deliverables.Count(d => d.ProjectId == a.ProjectId && d.PublishedVersionId != null && d.Status != DeliverableStatus.Archived),
                db.Deliverables.Count(d => d.ProjectId == a.ProjectId && d.PublishedVersionId != null && d.Status == DeliverableStatus.InReview)))
            .Take(500)
            .ToListAsync(ct);
    }

    public async Task<PortalProjectDetailDto> GetProjectAsync(Guid projectId, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var project = await clientAccess.ActiveGrants(me).Where(a => a.ProjectId == projectId).OrderBy(a => a.GrantedAt)
            .Select(a => new PortalProjectDto(a.ProjectId, a.Project!.Name, a.Project.Description, a.Project.Status, a.Project.StartDate, a.Project.DueDate,
                a.ClientId, a.Client!.DisplayName, a.Project.Workspace!.Name,
                db.Deliverables.Count(d => d.ProjectId == a.ProjectId && d.PublishedVersionId != null && d.Status != DeliverableStatus.Archived),
                db.Deliverables.Count(d => d.ProjectId == a.ProjectId && d.PublishedVersionId != null && d.Status == DeliverableStatus.InReview)))
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Project");
        var items = await deliverables.ListForClientAsync(projectId, ct);
        return new PortalProjectDetailDto(project, items);
    }

    public async Task<IReadOnlyList<MilestoneDto>> ListProjectMilestonesAsync(Guid projectId, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var hasAccess = await clientAccess.ActiveGrants(me).AnyAsync(a => a.ProjectId == projectId, ct);
        if (!hasAccess) throw new NotFoundException("Project");

        var rows = await db.ProjectMilestones.AsNoTracking()
            .Where(m => m.ProjectId == projectId && m.ShareWithClient)
            .OrderBy(m => m.DueDate == null).ThenBy(m => m.DueDate).ThenBy(m => m.CreatedAt)
            .Select(m => new
            {
                m,
                Total = db.Tasks.Count(t => t.MilestoneId == m.Id && !t.IsArchived && t.Status != TaskItemStatus.Cancelled),
                Done = db.Tasks.Count(t => t.MilestoneId == m.Id && !t.IsArchived && t.Status == TaskItemStatus.Done)
            })
            .ToListAsync(ct);

        return rows.Select(r => new MilestoneDto(
            r.m.Id, r.m.ProjectId, r.m.Title, r.m.Description, r.m.DueDate, r.m.Status, r.m.ShareWithClient,
            r.Total, r.Done, ProgressCalculator.Percent(r.Done, r.Total),
            r.m.CreatedAt, r.m.UpdatedAt, string.Empty)).ToList();
    }

    public async Task<PagedResult<ActivityDto>> ListActivityAsync(Guid? projectId, PageQuery query, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var sharedIds = clientAccess.ActiveGrants(me).Select(a => a.ProjectId);
        if (projectId is { } pid)
        {
            if (!await sharedIds.ContainsAsync(pid, ct)) throw new NotFoundException("Project");
            sharedIds = sharedIds.Where(id => id == pid);
        }

        return await db.ActivityLogs.AsNoTracking()
            .Where(a => a.ProjectId != null && sharedIds.Contains(a.ProjectId.Value) && ClientVisibleActivityTypes.Contains(a.ActionType))
            .OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id)
            .Select(a => new ActivityDto(a.Id, a.ActionType, a.Summary, a.ActorId, a.Actor!.FullName, a.ProjectId, null, a.CreatedAt))
            .ToPagedResultAsync(query, ct);
    }
}
