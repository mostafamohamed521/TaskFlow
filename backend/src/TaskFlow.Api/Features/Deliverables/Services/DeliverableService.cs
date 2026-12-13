using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Features.ClientPortal;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Deliverables;

/// <summary>
/// Deliverables are visible to internal project members (any state) and to client users with an active grant
/// (only when a version is published and the deliverable is not archived). Clients only ever see published versions
/// and their own client's reviews/change requests. Reviews are submitted by client users, bound to the authenticated
/// identity and to the CURRENT published version; review history is immutable.
/// </summary>
public sealed class DeliverableService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IAccessService access,
    IClientAccessService clientAccess,
    IActivityLogger activity,
    INotificationDispatcher notifications,
    IFileStorageService storage,
    IStorageQuotaService quota,
    TimeProvider clock) : IDeliverableService
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    private sealed record Ctx(Deliverable Deliverable, Guid WorkspaceId, ProjectAccess? Internal, Guid? ClientId)
    {
        public bool IsInternal => Internal is not null;
    }

    /// <summary>Resolves the caller's relationship to the deliverable; 404 when they have none.</summary>
    private async Task<Ctx> ResolveAsync(Guid id, CancellationToken ct, bool tracking = false)
    {
        var me = currentUser.UserId;
        var query = tracking ? db.Deliverables : db.Deliverables.AsNoTracking();
        var d = await query.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("Deliverable");
        var internalAccess = await access.TryGetProjectAccessAsync(d.ProjectId, me, ct);
        var clientId = await clientAccess.GetClientIdForProjectAsync(d.ProjectId, me, ct);
        if (internalAccess is not null)
            return new Ctx(d, internalAccess.WorkspaceId, internalAccess, clientId);
        if (clientId is not null && d.PublishedVersionId is not null && d.Status != DeliverableStatus.Archived)
        {
            var wsId = await db.Projects.Where(p => p.Id == d.ProjectId).Select(p => p.WorkspaceId).FirstAsync(ct);
            return new Ctx(d, wsId, null, clientId);
        }
        throw new NotFoundException("Deliverable");
    }

    private static ProjectAccess RequireInternal(Ctx c, ProjectPermission min, bool writable = true)
    {
        if (c.Internal is null) throw new ForbiddenException("Client users cannot perform this action.");
        if (!c.Internal.Has(min)) throw new ForbiddenException();
        if (writable && !c.Internal.IsWritable) throw new ConflictException("The project or workspace is archived.", "project_archived");
        return c.Internal;
    }

    public async Task<IReadOnlyList<DeliverableSummaryDto>> ListAsync(Guid projectId, CancellationToken ct)
    {
        await access.RequireProjectAsync(projectId, ProjectPermission.View, ct);
        return await SummaryQuery(db.Deliverables.AsNoTracking().Where(d => d.ProjectId == projectId)).ToListAsync(ct);
    }

    public async Task<IReadOnlyList<DeliverableSummaryDto>> ListForClientAsync(Guid projectId, CancellationToken ct)
    {
        if (await clientAccess.GetClientIdForProjectAsync(projectId, currentUser.UserId, ct) is null) throw new NotFoundException("Project");
        return await SummaryQuery(db.Deliverables.AsNoTracking()
            .Where(d => d.ProjectId == projectId && d.PublishedVersionId != null && d.Status != DeliverableStatus.Archived)).ToListAsync(ct);
    }

    private IQueryable<DeliverableSummaryDto> SummaryQuery(IQueryable<Deliverable> q) =>
        q.OrderByDescending(d => d.UpdatedAt).ThenBy(d => d.Id).Take(500)
            .Select(d => new DeliverableSummaryDto(d.Id, d.ProjectId, d.Title, d.Description, d.Status,
                d.PublishedVersion != null ? d.PublishedVersion.VersionNumber : null,
                d.PublishedVersion != null ? d.PublishedVersion.PublishedAt : null,
                db.DeliverableVersions.Count(v => v.DeliverableId == d.Id),
                db.ChangeRequests.Count(c => c.DeliverableId == d.Id && (c.Status == ChangeRequestStatus.Open || c.Status == ChangeRequestStatus.InProgress)),
                d.UpdatedAt));

    public async Task<DeliverableDetailDto> CreateAsync(Guid projectId, CreateDeliverableRequest r, CancellationToken ct)
    {
        var acc = await access.RequireProjectAsync(projectId, ProjectPermission.Edit, ct, requireWritable: true);
        var d = new Deliverable
        {
            Id = Guid.CreateVersion7(), ProjectId = projectId, Title = r.Title.Trim(), Description = TextNormalizer.CleanOptional(r.Description),
            Status = DeliverableStatus.Draft, CreatedById = currentUser.UserId, CreatedAt = Now
        };
        db.Deliverables.Add(d);
        activity.Log(acc.WorkspaceId, projectId, null, ActivityTypes.DeliverableCreated, $"Created deliverable \"{d.Title}\"");
        await db.SaveChangesAsync(ct);
        return await GetAsync(d.Id, ct);
    }

    public async Task<DeliverableDetailDto> GetAsync(Guid id, CancellationToken ct)
    {
        var c = await ResolveAsync(id, ct);
        var d = c.Deliverable;
        var projectName = await db.Projects.Where(p => p.Id == d.ProjectId).Select(p => p.Name).FirstAsync(ct);
        var versions = await VersionsAsync(c, ct);
        var reviews = await ReviewsAsync(c, ct);
        var changes = await ChangeRequestsAsync(c, ct);
        var createdBy = c.IsInternal ? await db.Users.Where(u => u.Id == d.CreatedById).Select(u => u.FullName).FirstOrDefaultAsync(ct) : null;
        var canEdit = c.Internal is { } i && i.IsWritable && i.Has(ProjectPermission.Edit) && d.Status != DeliverableStatus.Archived;
        var canPublish = c.Internal is { } j && j.IsWritable && j.Has(ProjectPermission.Manage) && DeliverableStateMachine.CanPublish(d.Status);
        var canReview = c.ClientId is not null && DeliverableStateMachine.CanReview(d.Status) &&
                        !await db.DeliverableReviews.AnyAsync(r => r.DeliverableVersionId == d.PublishedVersionId && r.ReviewerUserId == currentUser.UserId, ct);
        return new DeliverableDetailDto(d.Id, d.ProjectId, projectName, d.Title, d.Description, d.Status,
            c.IsInternal ? DeliverableViewer.Internal : DeliverableViewer.Client, d.PublishedVersionId, versions, reviews, changes,
            canEdit, canPublish, canReview, createdBy, d.CreatedAt, d.UpdatedAt, c.IsInternal ? d.RowVersion.ToToken() : null);
    }

    public async Task<DeliverableDetailDto> UpdateAsync(Guid id, UpdateDeliverableRequest r, CancellationToken ct)
    {
        var c = await ResolveAsync(id, ct, tracking: true);
        RequireInternal(c, ProjectPermission.Edit);
        var d = c.Deliverable;
        if (d.Status == DeliverableStatus.Archived) throw new ConflictException("The deliverable is archived.", "deliverable_archived");
        db.ApplyClientRowVersion(d, r.RowVersion);
        if (r.Title is not null) d.Title = r.Title.Trim();
        if (r.Description is not null) d.Description = TextNormalizer.CleanOptional(r.Description);
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    public async Task<DeliverableDetailDto> ArchiveAsync(Guid id, CancellationToken ct)
    {
        var c = await ResolveAsync(id, ct, tracking: true);
        RequireInternal(c, ProjectPermission.Manage);
        if (!DeliverableStateMachine.CanArchive(c.Deliverable.Status)) throw new ConflictException("The deliverable is already archived.", "invalid_transition");
        c.Deliverable.Status = DeliverableStatus.Archived;
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    public async Task<DeliverableVersionDto> UploadVersionAsync(Guid id, IFormFile file, string? notes, CancellationToken ct)
    {
        var c = await ResolveAsync(id, ct);
        var acc = RequireInternal(c, ProjectPermission.Edit);
        if (!DeliverableStateMachine.CanUploadVersion(c.Deliverable.Status)) throw new ConflictException("The deliverable is archived.", "deliverable_archived");
        if (notes is { Length: > 2000 }) throw new ValidationAppException("notes", "Notes cannot exceed 2000 characters.");

        await quota.EnsureWithinQuotaAsync(acc.WorkspaceId, currentUser.UserId, file.Length, ct);
        var stored = await storage.SaveAsync(file, FileCategory.Deliverable, ct);
        try
        {
            for (var attempt = 0; ; attempt++)
            {
                var next = (await db.DeliverableVersions.Where(v => v.DeliverableId == id).MaxAsync(v => (int?)v.VersionNumber, ct) ?? 0) + 1;
                var version = new DeliverableVersion
                {
                    Id = Guid.CreateVersion7(), DeliverableId = id, VersionNumber = next, StorageKey = stored.StorageKey,
                    OriginalName = stored.OriginalName, ContentType = stored.ContentType, Size = stored.Size,
                    Notes = TextNormalizer.CleanOptional(notes), UploadedById = currentUser.UserId, CreatedAt = Now
                };
                db.DeliverableVersions.Add(version);
                activity.Log(acc.WorkspaceId, c.Deliverable.ProjectId, null, ActivityTypes.DeliverableVersionUploaded,
                    $"Uploaded version {next} of \"{c.Deliverable.Title}\"");
                try
                {
                    // Unique (DeliverableId, VersionNumber) makes concurrent uploads safe: the loser retries with the next number.
                    await db.SaveChangesAsync(ct);
                    return (await VersionsAsync(c, ct)).First(v => v.Id == version.Id);
                }
                catch (DbUpdateException ex) when (DbExceptionClassifier.IsUniqueViolation(ex) && attempt < 3)
                {
                    db.ChangeTracker.Clear();
                }
            }
        }
        catch
        {
            await storage.DeleteAsync(stored.StorageKey, CancellationToken.None);
            throw;
        }
    }

    public async Task<IReadOnlyList<DeliverableVersionDto>> ListVersionsAsync(Guid id, CancellationToken ct) =>
        await VersionsAsync(await ResolveAsync(id, ct), ct);

    public async Task<(Stream Stream, string ContentType, string FileName)> DownloadVersionAsync(Guid id, Guid versionId, CancellationToken ct)
    {
        var c = await ResolveAsync(id, ct);
        var v = await db.DeliverableVersions.AsNoTracking().FirstOrDefaultAsync(x => x.Id == versionId && x.DeliverableId == id, ct)
                ?? throw new NotFoundException("Version");
        // Clients can only download versions that were published; unpublished files do not exist for them.
        if (!c.IsInternal && v.PublishedAt is null) throw new NotFoundException("Version");
        return (await storage.OpenReadAsync(v.StorageKey, ct), v.ContentType, v.OriginalName);
    }

    public async Task<DeliverableDetailDto> PublishAsync(Guid id, PublishDeliverableRequest r, CancellationToken ct)
    {
        var c = await ResolveAsync(id, ct, tracking: true);
        var acc = RequireInternal(c, ProjectPermission.Manage);
        var d = c.Deliverable;
        if (!DeliverableStateMachine.CanPublish(d.Status)) throw new ConflictException("Archived deliverables cannot be published.", "invalid_transition");
        var version = await db.DeliverableVersions.FirstOrDefaultAsync(v => v.Id == r.VersionId && v.DeliverableId == id, ct)
                      ?? throw new NotFoundException("Version");
        if (d.PublishedVersionId == version.Id && d.Status is DeliverableStatus.InReview or DeliverableStatus.Approved)
            throw new ConflictException("This version is already published.", "already_published");

        version.PublishedAt ??= Now;
        d.PublishedVersionId = version.Id;
        d.Status = DeliverableStatus.InReview;
        activity.Log(acc.WorkspaceId, d.ProjectId, null, ActivityTypes.DeliverablePublished, $"Published version {version.VersionNumber} of \"{d.Title}\"",
            new { versionId = version.Id, version.VersionNumber });
        var recipients = await clientAccess.ClientUserIdsForProjectAsync(d.ProjectId, ct);
        await notifications.NotifyAsync(recipients, NotificationType.DeliverablePublished, "New deliverable to review",
            $"\"{d.Title}\" version {version.VersionNumber} is ready for your review.", "deliverable", d.Id, ct);
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    public async Task<IReadOnlyList<DeliverableReviewDto>> ListReviewsAsync(Guid id, CancellationToken ct) =>
        await ReviewsAsync(await ResolveAsync(id, ct), ct);

    public async Task<DeliverableReviewDto> ReviewAsync(Guid id, CreateReviewRequest r, CancellationToken ct)
    {
        var c = await ResolveAsync(id, ct, tracking: true);
        var me = currentUser.UserId;
        // Reviewer identity comes only from the auth cookie; only client users with an active grant may review.
        if (c.ClientId is not { } clientId) throw new ForbiddenException("Only client users with access to this project can review deliverables.");
        var d = c.Deliverable;

        var version = await db.DeliverableVersions.AsNoTracking().FirstOrDefaultAsync(v => v.Id == r.VersionId && v.DeliverableId == id, ct);
        if (version is null || version.PublishedAt is null) throw new NotFoundException("Version");
        if (version.Id != d.PublishedVersionId)
            throw new ConflictException("Only the currently published version can be reviewed.", "not_current_version");
        if (!DeliverableStateMachine.CanReview(d.Status))
            throw new ConflictException($"The deliverable is not awaiting review (status: {d.Status}).", "invalid_transition");

        var decision = r.Decision!.Value;
        var review = new DeliverableReview
        {
            Id = Guid.CreateVersion7(), DeliverableId = id, DeliverableVersionId = version.Id, ReviewerUserId = me, ClientId = clientId,
            Decision = decision, Comment = TextNormalizer.CleanOptional(r.Comment), CreatedAt = Now
        };
        db.DeliverableReviews.Add(review);
        d.Status = DeliverableStateMachine.AfterReview(decision);
        if (decision == ReviewDecision.ChangesRequested)
        {
            var crTitle = review.Comment!.Length > 100 ? review.Comment[..97] + "..." : review.Comment;
            db.ChangeRequests.Add(new ChangeRequest
            {
                Id = Guid.CreateVersion7(), DeliverableId = id, DeliverableVersionId = version.Id, ReviewId = review.Id, OpenedById = me,
                ClientId = clientId, Title = crTitle, Priority = Priority.High, Description = review.Comment!, Status = ChangeRequestStatus.Open, CreatedAt = Now
            });
        }

        var reviewer = await db.Users.Where(u => u.Id == me).Select(u => u.FullName).FirstAsync(ct);
        db.ActivityLogs.Add(new ActivityLog
        {
            Id = Guid.CreateVersion7(), WorkspaceId = c.WorkspaceId, ProjectId = d.ProjectId, ActorId = me, ActionType = ActivityTypes.DeliverableReviewed,
            Summary = $"{reviewer} {(decision == ReviewDecision.Approved ? "approved" : "requested changes on")} \"{d.Title}\" v{version.VersionNumber}",
            CreatedAt = Now
        });
        await notifications.NotifyAsync(await InternalRecipientsAsync(d, ct), NotificationType.DeliverableReviewed,
            decision == ReviewDecision.Approved ? "Deliverable approved" : "Changes requested",
            $"{reviewer} {(decision == ReviewDecision.Approved ? "approved" : "requested changes on")} \"{d.Title}\".", "deliverable", id, ct);

        try
        {
            await db.SaveChangesAsync(ct); // RowVersion on Deliverable + unique (version, reviewer) => no double decisions
        }
        catch (DbUpdateException ex) when (DbExceptionClassifier.IsUniqueViolation(ex))
        {
            throw new ConflictException("You have already reviewed this version.", "already_reviewed");
        }
        return (await ReviewsAsync(c, ct)).First(x => x.Id == review.Id);
    }

    public async Task<IReadOnlyList<ChangeRequestDto>> ListChangeRequestsAsync(Guid id, CancellationToken ct) =>
        await ChangeRequestsAsync(await ResolveAsync(id, ct), ct);

    public async Task<ChangeRequestDto> CreateChangeRequestAsync(Guid id, CreateChangeRequestRequest r, CancellationToken ct)
    {
        var c = await ResolveAsync(id, ct);
        if (!c.IsInternal && c.ClientId is null) throw new NotFoundException("Deliverable");
        if (c.IsInternal && c.ClientId is null) RequireInternal(c, ProjectPermission.Edit);
        if (c.Deliverable.Status == DeliverableStatus.Archived) throw new ConflictException("The deliverable is archived.", "deliverable_archived");
        if (r.VersionId is { } vid)
        {
            var ok = await db.DeliverableVersions.AnyAsync(v => v.Id == vid && v.DeliverableId == id && (c.IsInternal || v.PublishedAt != null), ct);
            if (!ok) throw new NotFoundException("Version");
        }
        var me = currentUser.UserId;
        var desc = r.Description.Trim();
        var title = TextNormalizer.CleanOptional(r.Title) ?? (desc.Length > 100 ? desc[..97] + "..." : desc);
        var cr = new ChangeRequest
        {
            Id = Guid.CreateVersion7(), DeliverableId = id, DeliverableVersionId = r.VersionId, OpenedById = me,
            ClientId = c.ClientId, Title = title, Priority = r.Priority ?? Priority.Medium,
            Description = desc, Status = ChangeRequestStatus.Open, CreatedAt = Now
        };
        db.ChangeRequests.Add(cr);
        await notifications.NotifyAsync(await InternalRecipientsAsync(c.Deliverable, ct), NotificationType.ChangeRequestOpened, "New change request",
            $"A change request was opened on \"{c.Deliverable.Title}\".", "deliverable", id, ct);
        await db.SaveChangesAsync(ct);
        return (await ChangeRequestsAsync(c, ct)).First(x => x.Id == cr.Id);
    }

    public async Task<ChangeRequestDto> UpdateChangeRequestAsync(Guid changeRequestId, UpdateChangeRequestRequest r, CancellationToken ct)
    {
        var cr = await db.ChangeRequests.FirstOrDefaultAsync(x => x.Id == changeRequestId, ct) ?? throw new NotFoundException("Change request");
        var c = await ResolveAsync(cr.DeliverableId, ct);
        RequireInternal(c, ProjectPermission.Edit);
        var to = r.Status!.Value;
        if (!DeliverableStateMachine.CanTransition(cr.Status, to))
            throw new ConflictException($"A change request cannot move from {cr.Status} to {to}.", "invalid_transition");
        cr.Status = to;
        cr.ResolutionNote = TextNormalizer.CleanOptional(r.ResolutionNote) ?? cr.ResolutionNote;
        if (to is ChangeRequestStatus.Resolved or ChangeRequestStatus.Rejected) { cr.ResolvedAt = Now; cr.ResolvedById = currentUser.UserId; }
        else { cr.ResolvedAt = null; cr.ResolvedById = null; }
        await notifications.NotifyAsync([cr.OpenedById], NotificationType.ChangeRequestUpdated, "Change request updated",
            $"Your change request on \"{c.Deliverable.Title}\" is now {to}.", "deliverable", cr.DeliverableId, ct);
        await db.SaveChangesAsync(ct);
        return (await ChangeRequestsAsync(c, ct)).First(x => x.Id == cr.Id);
    }

    public async Task<IReadOnlyList<DeliverableCommentDto>> ListCommentsAsync(Guid id, CancellationToken ct)
    {
        var c = await ResolveAsync(id, ct);
        var q = db.DeliverableComments.AsNoTracking().Where(x => x.DeliverableId == id);
        if (!c.IsInternal) q = q.Where(x => !x.IsInternal);
        return await q.OrderBy(x => x.CreatedAt).ThenBy(x => x.Id)
            .Select(x => new DeliverableCommentDto(
                x.Id, x.DeliverableId, x.AuthorId, x.Author!.FullName,
                x.Author.AvatarStorageKey != null ? $"/api/v1/users/{x.AuthorId}/avatar" : null,
                x.Body, x.IsInternal, x.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task<DeliverableCommentDto> AddCommentAsync(Guid id, CreateDeliverableCommentRequest r, CancellationToken ct)
    {
        var c = await ResolveAsync(id, ct);
        if (!c.IsInternal && c.ClientId is null) throw new NotFoundException("Deliverable");
        if (c.IsInternal && c.ClientId is null) RequireInternal(c, ProjectPermission.Edit);
        if (c.Deliverable.Status == DeliverableStatus.Archived) throw new ConflictException("The deliverable is archived.", "deliverable_archived");

        var me = currentUser.UserId;
        var isInternal = c.IsInternal && r.IsInternal;
        var comment = new DeliverableComment
        {
            Id = Guid.CreateVersion7(),
            DeliverableId = id,
            AuthorId = me,
            Body = r.Body.Trim(),
            IsInternal = isInternal,
            CreatedAt = Now
        };
        db.DeliverableComments.Add(comment);
        await db.SaveChangesAsync(ct);

        var author = await db.Users.AsNoTracking().Where(u => u.Id == me)
            .Select(u => new { u.FullName, HasAvatar = u.AvatarStorageKey != null }).FirstAsync(ct);
        return new DeliverableCommentDto(comment.Id, id, me, author.FullName,
            author.HasAvatar ? $"/api/v1/users/{me}/avatar" : null, comment.Body, comment.IsInternal, comment.CreatedAt);
    }

    // ------------------------------------------------------------ filtered reads

    private async Task<List<DeliverableVersionDto>> VersionsAsync(Ctx c, CancellationToken ct)
    {
        var id = c.Deliverable.Id;
        var current = c.Deliverable.PublishedVersionId;
        var internalView = c.IsInternal;
        var rows = await db.DeliverableVersions.AsNoTracking()
            .Where(v => v.DeliverableId == id && (internalView || v.PublishedAt != null))
            .OrderByDescending(v => v.VersionNumber)
            .Select(v => new { v.Id, v.VersionNumber, v.OriginalName, v.ContentType, v.Size, v.Notes, UploadedBy = v.UploadedBy!.FullName, v.CreatedAt, v.PublishedAt })
            .ToListAsync(ct);
        return rows.Select(v => new DeliverableVersionDto(v.Id, v.VersionNumber, v.OriginalName, v.ContentType, v.Size, v.Notes,
            v.UploadedBy, v.CreatedAt, v.PublishedAt, v.Id == current, $"/api/v1/deliverables/{id}/versions/{v.Id}/download")).ToList();
    }

    private Task<List<DeliverableReviewDto>> ReviewsAsync(Ctx c, CancellationToken ct)
    {
        var id = c.Deliverable.Id;
        var internalView = c.IsInternal;
        var clientId = c.ClientId;
        return db.DeliverableReviews.AsNoTracking()
            .Where(r => r.DeliverableId == id && (internalView || r.ClientId == clientId))
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new DeliverableReviewDto(r.Id, r.DeliverableVersionId, r.DeliverableVersion!.VersionNumber, r.ReviewerUserId, r.Reviewer!.FullName,
                db.Clients.Where(x => x.Id == r.ClientId).Select(x => x.DisplayName).FirstOrDefault(), r.Decision, r.Comment, r.CreatedAt))
            .ToListAsync(ct);
    }

    private Task<List<ChangeRequestDto>> ChangeRequestsAsync(Ctx c, CancellationToken ct)
    {
        var id = c.Deliverable.Id;
        var internalView = c.IsInternal;
        var clientId = c.ClientId;
        return db.ChangeRequests.AsNoTracking()
            .Where(x => x.DeliverableId == id && (internalView || x.ClientId == clientId))
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new ChangeRequestDto(x.Id, x.DeliverableId, x.DeliverableVersionId, x.OpenedBy!.FullName,
                db.Clients.Where(cl => cl.Id == x.ClientId).Select(cl => cl.DisplayName).FirstOrDefault(),
                x.Description, x.Status, x.ResolutionNote, x.CreatedAt, x.ResolvedAt, x.Title, x.Priority))
            .ToListAsync(ct);
    }

    /// <summary>Deliverable creator + project managers (all of whom can open the deliverable).</summary>
    private async Task<List<Guid>> InternalRecipientsAsync(Deliverable d, CancellationToken ct)
    {
        var managers = await db.ProjectMembers.Where(m => m.ProjectId == d.ProjectId && m.AccessLevel == ProjectAccessLevel.Manager)
            .Select(m => m.UserId).ToListAsync(ct);
        managers.Add(d.CreatedById);
        return managers;
    }
}
