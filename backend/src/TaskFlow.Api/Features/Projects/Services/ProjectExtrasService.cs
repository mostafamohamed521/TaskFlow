using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Projects;

public interface IProjectExtrasService
{
    Task<IReadOnlyList<MilestoneDto>> ListMilestonesAsync(Guid projectId, CancellationToken ct);
    Task<MilestoneDto> CreateMilestoneAsync(Guid projectId, CreateMilestoneRequest r, CancellationToken ct);
    Task<MilestoneDto> UpdateMilestoneAsync(Guid milestoneId, UpdateMilestoneRequest r, CancellationToken ct);
    Task DeleteMilestoneAsync(Guid milestoneId, CancellationToken ct);

    Task<IReadOnlyList<LabelDto>> ListLabelsAsync(Guid projectId, CancellationToken ct);
    Task<LabelDto> CreateLabelAsync(Guid projectId, CreateLabelRequest r, CancellationToken ct);
    Task DeleteLabelAsync(Guid labelId, CancellationToken ct);
}

public sealed class ProjectExtrasService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IAccessService access,
    IActivityLogger activity,
    TimeProvider clock) : IProjectExtrasService
{
    public async Task<IReadOnlyList<MilestoneDto>> ListMilestonesAsync(Guid projectId, CancellationToken ct)
    {
        await access.RequireProjectAsync(projectId, ProjectPermission.View, ct);
        return await QueryMilestones(projectId, null, ct);
    }

    public async Task<MilestoneDto> CreateMilestoneAsync(Guid projectId, CreateMilestoneRequest r, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(projectId, ProjectPermission.Edit, ct, requireWritable: true);
        var m = new ProjectMilestone
        {
            Id = Guid.CreateVersion7(),
            ProjectId = projectId,
            Title = r.Title.Trim(),
            Description = TextNormalizer.CleanOptional(r.Description),
            DueDate = r.DueDate,
            Status = r.Status ?? MilestoneStatus.Upcoming,
            ShareWithClient = r.ShareWithClient,
            CreatedById = currentUser.UserId,
            CreatedAt = clock.GetUtcNow().UtcDateTime
        };
        db.ProjectMilestones.Add(m);
        activity.Log(acc.WorkspaceId, projectId, null, ActivityTypes.ProjectUpdated, $"Created milestone \"{m.Title}\"");
        await db.SaveChangesAsync(ct);
        return (await QueryMilestones(projectId, m.Id, ct)).Single();
    }

    public async Task<MilestoneDto> UpdateMilestoneAsync(Guid milestoneId, UpdateMilestoneRequest r, CancellationToken ct)
    {
        var m = await db.ProjectMilestones.FirstOrDefaultAsync(x => x.Id == milestoneId, ct) ?? throw new NotFoundException("Milestone");
        await access.RequireProjectAsync(m.ProjectId, ProjectPermission.Edit, ct, requireWritable: true);
        db.ApplyClientRowVersion(m, r.RowVersion);

        if (r.Title is not null) m.Title = r.Title.Trim();
        if (r.Description is not null) m.Description = TextNormalizer.CleanOptional(r.Description);
        if (r.ClearDueDate) m.DueDate = null; else if (r.DueDate is { } d) m.DueDate = d;
        if (r.Status is { } st) m.Status = st;
        if (r.ShareWithClient is { } sh) m.ShareWithClient = sh;
        await db.SaveChangesAsync(ct);
        return (await QueryMilestones(m.ProjectId, m.Id, ct)).Single();
    }

    public async Task DeleteMilestoneAsync(Guid milestoneId, CancellationToken ct)
    {
        var m = await db.ProjectMilestones.FirstOrDefaultAsync(x => x.Id == milestoneId, ct) ?? throw new NotFoundException("Milestone");
        await access.RequireProjectAsync(m.ProjectId, ProjectPermission.Manage, ct, requireWritable: true);
        await db.Tasks.IgnoreQueryFilters().Where(t => t.MilestoneId == milestoneId)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.MilestoneId, (Guid?)null), ct);
        db.ProjectMilestones.Remove(m);
        await db.SaveChangesAsync(ct);
    }

    private async Task<List<MilestoneDto>> QueryMilestones(Guid projectId, Guid? onlyId, CancellationToken ct)
    {
        var q = db.ProjectMilestones.AsNoTracking().Where(m => m.ProjectId == projectId);
        if (onlyId is { } id) q = q.Where(m => m.Id == id);
        var rows = await q.OrderBy(m => m.DueDate == null).ThenBy(m => m.DueDate).ThenBy(m => m.CreatedAt)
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
            r.m.CreatedAt, r.m.UpdatedAt, r.m.RowVersion.ToToken())).ToList();
    }

    public async Task<IReadOnlyList<LabelDto>> ListLabelsAsync(Guid projectId, CancellationToken ct)
    {
        await access.RequireProjectAsync(projectId, ProjectPermission.View, ct);
        return await db.ProjectLabels.AsNoTracking()
            .Where(l => l.ProjectId == projectId)
            .OrderBy(l => l.Name)
            .Select(l => new LabelDto(l.Id, l.ProjectId, l.Name, l.Color, l.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task<LabelDto> CreateLabelAsync(Guid projectId, CreateLabelRequest r, CancellationToken ct)
    {
        await access.RequireProjectAsync(projectId, ProjectPermission.Edit, ct, requireWritable: true);
        var name = r.Name.Trim();
        if (await db.ProjectLabels.AnyAsync(l => l.ProjectId == projectId && l.Name == name, ct))
            throw new ConflictException("A label with this name already exists in the project.", "duplicate_label");

        var label = new ProjectLabel
        {
            Id = Guid.CreateVersion7(),
            ProjectId = projectId,
            Name = name,
            Color = string.IsNullOrWhiteSpace(r.Color) ? "#4CAF7B" : r.Color.Trim(),
            CreatedAt = clock.GetUtcNow().UtcDateTime
        };
        db.ProjectLabels.Add(label);
        await db.SaveChangesAsync(ct);
        return new LabelDto(label.Id, label.ProjectId, label.Name, label.Color, label.CreatedAt);
    }

    public async Task DeleteLabelAsync(Guid labelId, CancellationToken ct)
    {
        var label = await db.ProjectLabels.FirstOrDefaultAsync(l => l.Id == labelId, ct) ?? throw new NotFoundException("Label");
        await access.RequireProjectAsync(label.ProjectId, ProjectPermission.Edit, ct, requireWritable: true);
        await db.TaskLabels.IgnoreQueryFilters().Where(tl => tl.LabelId == labelId).ExecuteDeleteAsync(ct);
        db.ProjectLabels.Remove(label);
        await db.SaveChangesAsync(ct);
    }
}
