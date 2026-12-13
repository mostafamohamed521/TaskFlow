using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class TaskCollaborationService(
    TaskFlowDbContext db,
    ICurrentUser currentUser,
    IAccessService access,
    IActivityLogger activity,
    INotificationDispatcher notifications,
    IFileStorageService storage,
    IStorageQuotaService quota,
    TimeProvider clock) : ITaskCollaborationService
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    // ------------------------------------------------------------ assignees

    public async Task<IReadOnlyList<UserRefDto>> AddAssigneeAsync(Guid taskId, Guid userId, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(taskId, ProjectPermission.Edit, ct, requireWritable: true);
        var target = await access.TryGetProjectAccessAsync(task.ProjectId, userId, ct);
        if (target is null || !target.Has(ProjectPermission.Edit))
            throw new BusinessRuleException("Assignees must be project members with edit access (or workspace admins).", "assignee_not_eligible");
        if (await db.TaskAssignees.AnyAsync(a => a.TaskId == taskId && a.UserId == userId, ct))
            throw new ConflictException("The user is already assigned to this task.", "already_assigned");

        db.TaskAssignees.Add(new TaskAssignee { TaskId = taskId, UserId = userId, AddedAt = Now, AddedById = currentUser.UserId });
        var name = await db.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstAsync(ct);
        activity.Log(acc.WorkspaceId, task.ProjectId, taskId, ActivityTypes.TaskAssigned, $"Assigned {name}", new { userId });
        await notifications.NotifyAsync([userId], NotificationType.TaskAssigned, "Task assigned to you",
            $"You were assigned to \"{task.Title}\".", "task", taskId, ct);
        await db.SaveChangesAsync(ct);
        return await AssigneesAsync(taskId, ct);
    }

    public async Task RemoveAssigneeAsync(Guid taskId, Guid userId, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(taskId, ProjectPermission.Edit, ct, requireWritable: true);
        var row = await db.TaskAssignees.FirstOrDefaultAsync(a => a.TaskId == taskId && a.UserId == userId, ct)
                  ?? throw new NotFoundException("Assignee");
        db.TaskAssignees.Remove(row);
        var name = await db.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstAsync(ct);
        activity.Log(acc.WorkspaceId, task.ProjectId, taskId, ActivityTypes.TaskUnassigned, $"Unassigned {name}", new { userId });
        await db.SaveChangesAsync(ct);
    }

    private async Task<IReadOnlyList<UserRefDto>> AssigneesAsync(Guid taskId, CancellationToken ct)
    {
        var rows = await db.TaskAssignees.AsNoTracking().Where(a => a.TaskId == taskId).OrderBy(a => a.AddedAt)
            .Select(a => new { a.UserId, a.User!.FullName, HasAvatar = a.User.AvatarStorageKey != null }).ToListAsync(ct);
        return rows.Select(r => TaskProjections.ToRef(r.UserId, r.FullName, r.HasAvatar)).ToList();
    }

    // ------------------------------------------------------------ checklist

    public async Task<IReadOnlyList<ChecklistItemDto>> ListChecklistAsync(Guid taskId, CancellationToken ct)
    {
        await access.RequireTaskAsync(taskId, ProjectPermission.View, ct);
        return await ChecklistAsync(taskId, ct);
    }

    public async Task<ChecklistItemDto> AddChecklistItemAsync(Guid taskId, CreateChecklistItemRequest r, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(taskId, ProjectPermission.Edit, ct, requireWritable: true);
        var items = await db.TaskChecklistItems.Where(c => c.TaskId == taskId).OrderBy(c => c.Position).ThenBy(c => c.Id).ToListAsync(ct);
        if (items.Count >= 200) throw new BusinessRuleException("A task can have at most 200 checklist items.", "too_many_items");
        var item = new TaskChecklistItem { Id = Guid.CreateVersion7(), TaskId = taskId, Title = r.Title.Trim(), CreatedAt = Now };
        items.Insert(Math.Clamp(r.Position ?? items.Count, 0, items.Count), item);
        for (var i = 0; i < items.Count; i++) items[i].Position = i; // keeps positions unique and contiguous
        db.TaskChecklistItems.Add(item);
        activity.Log(acc.WorkspaceId, task.ProjectId, taskId, ActivityTypes.ChecklistChanged, $"Added checklist item \"{item.Title}\"");
        await db.SaveChangesAsync(ct);
        return new ChecklistItemDto(item.Id, item.Title, item.IsCompleted, item.Position, item.CompletedAt);
    }

    public async Task<ChecklistItemDto> UpdateChecklistItemAsync(Guid taskId, Guid itemId, UpdateChecklistItemRequest r, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(taskId, ProjectPermission.Edit, ct, requireWritable: true);
        var item = await db.TaskChecklistItems.FirstOrDefaultAsync(c => c.Id == itemId && c.TaskId == taskId, ct)
                   ?? throw new NotFoundException("Checklist item");
        if (r.Title is not null) item.Title = r.Title.Trim();
        if (r.IsCompleted is { } done && done != item.IsCompleted)
        {
            item.IsCompleted = done;
            item.CompletedAt = done ? Now : null;
            item.CompletedById = done ? currentUser.UserId : null;
            activity.Log(acc.WorkspaceId, task.ProjectId, taskId, ActivityTypes.ChecklistChanged,
                done ? $"Completed \"{item.Title}\"" : $"Reopened \"{item.Title}\"");
        }
        await db.SaveChangesAsync(ct);
        return new ChecklistItemDto(item.Id, item.Title, item.IsCompleted, item.Position, item.CompletedAt);
    }

    public async Task DeleteChecklistItemAsync(Guid taskId, Guid itemId, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(taskId, ProjectPermission.Edit, ct, requireWritable: true);
        var items = await db.TaskChecklistItems.Where(c => c.TaskId == taskId).OrderBy(c => c.Position).ThenBy(c => c.Id).ToListAsync(ct);
        var item = items.FirstOrDefault(c => c.Id == itemId) ?? throw new NotFoundException("Checklist item");
        items.Remove(item);
        db.TaskChecklistItems.Remove(item);
        for (var i = 0; i < items.Count; i++) items[i].Position = i;
        activity.Log(acc.WorkspaceId, task.ProjectId, taskId, ActivityTypes.ChecklistChanged, $"Removed checklist item \"{item.Title}\"");
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<ChecklistItemDto>> ReorderChecklistAsync(Guid taskId, ReorderChecklistRequest r, CancellationToken ct)
    {
        await access.RequireTaskAsync(taskId, ProjectPermission.Edit, ct, requireWritable: true);
        var items = await db.TaskChecklistItems.Where(c => c.TaskId == taskId).ToListAsync(ct);
        if (!KanbanOrdering.IsPermutationOf(r.ItemIds, items.Select(i => i.Id).ToList()))
            throw new ValidationAppException("itemIds", "itemIds must list every checklist item of the task exactly once.");
        for (var i = 0; i < r.ItemIds.Count; i++) items.First(x => x.Id == r.ItemIds[i]).Position = i;
        await db.SaveChangesAsync(ct);
        return await ChecklistAsync(taskId, ct);
    }

    private Task<List<ChecklistItemDto>> ChecklistAsync(Guid taskId, CancellationToken ct) =>
        db.TaskChecklistItems.AsNoTracking().Where(c => c.TaskId == taskId).OrderBy(c => c.Position).ThenBy(c => c.Id)
            .Select(c => new ChecklistItemDto(c.Id, c.Title, c.IsCompleted, c.Position, c.CompletedAt)).ToListAsync(ct);

    // ------------------------------------------------------------ comments (internal only; never exposed to clients)

    public async Task<PagedResult<CommentDto>> ListCommentsAsync(Guid taskId, PageQuery query, CancellationToken ct)
    {
        var (_, acc) = await access.RequireTaskAsync(taskId, ProjectPermission.View, ct);
        var me = currentUser.UserId;
        var canModerate = acc.Has(ProjectPermission.Manage) && acc.IsWritable;
        var page = await db.TaskComments.AsNoTracking().Where(c => c.TaskId == taskId && c.DeletedAt == null)
            .OrderBy(c => c.CreatedAt).ThenBy(c => c.Id)
            .Select(c => new
            {
                c.Id, c.AuthorId, c.Author!.FullName, HasAvatar = c.Author.AvatarStorageKey != null,
                c.Body, c.CreatedAt, c.EditedAt, c.ParentCommentId,
                Attachments = db.TaskAttachments.Where(a => a.CommentId == c.Id)
                    .OrderBy(a => a.CreatedAt)
                    .Select(a => new AttachmentDto(a.Id, taskId, a.OriginalName, a.ContentType, a.Size,
                        new UserRefDto(a.UploadedById, a.UploadedBy!.FullName, a.UploadedBy.AvatarStorageKey != null ? $"/api/v1/users/{a.UploadedById}/avatar" : null),
                        a.CreatedAt, $"/api/v1/attachments/{a.Id}/download"))
                    .ToList()
            })
            .ToPagedResultAsync(query, ct);
        return page.Map(c => new CommentDto(c.Id, taskId, TaskProjections.ToRef(c.AuthorId, c.FullName, c.HasAvatar), c.Body, c.CreatedAt, c.EditedAt,
            acc.IsWritable && c.AuthorId == me, acc.IsWritable && (c.AuthorId == me || canModerate), c.ParentCommentId, c.Attachments));
    }

    public async Task<CommentDto> AddCommentAsync(Guid taskId, CommentRequest r, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(taskId, ProjectPermission.Edit, ct, requireWritable: true);
        if (r.ParentCommentId is { } parentId)
        {
            var parentExists = await db.TaskComments.AnyAsync(c => c.Id == parentId && c.TaskId == taskId && c.DeletedAt == null, ct);
            if (!parentExists) throw new BusinessRuleException("Parent comment must belong to the same task.", "invalid_parent_comment");
        }
        var me = currentUser.UserId;
        var comment = new TaskComment { Id = Guid.CreateVersion7(), TaskId = taskId, ParentCommentId = r.ParentCommentId, AuthorId = me, Body = r.Body.Trim(), CreatedAt = Now };
        db.TaskComments.Add(comment);
        activity.Log(acc.WorkspaceId, task.ProjectId, taskId, ActivityTypes.CommentAdded, "Added a comment");
        var recipients = await db.TaskAssignees.Where(a => a.TaskId == taskId).Select(a => a.UserId).ToListAsync(ct);
        recipients.Add(task.CreatedById);
        var authorName = await db.Users.Where(u => u.Id == me).Select(u => u.FullName).FirstAsync(ct);
        await notifications.NotifyAsync(recipients, NotificationType.TaskComment, "New comment",
            $"{authorName} commented on \"{task.Title}\".", "task", taskId, ct);
        await db.SaveChangesAsync(ct);
        var hasAvatar = await db.Users.Where(u => u.Id == me).Select(u => u.AvatarStorageKey != null).FirstAsync(ct);
        return new CommentDto(comment.Id, taskId, TaskProjections.ToRef(me, authorName, hasAvatar), comment.Body, comment.CreatedAt, null, true, true, comment.ParentCommentId, []);
    }

    public async Task<CommentDto> EditCommentAsync(Guid commentId, CommentRequest r, CancellationToken ct)
    {
        var comment = await db.TaskComments.Include(c => c.Author).FirstOrDefaultAsync(c => c.Id == commentId && c.DeletedAt == null, ct)
                      ?? throw new NotFoundException("Comment");
        var (_, acc) = await access.RequireTaskAsync(comment.TaskId, ProjectPermission.View, ct, requireWritable: true);
        // Only the author may edit the text of a comment (managers may delete, not rewrite).
        if (comment.AuthorId != currentUser.UserId) throw new ForbiddenException("Only the author can edit this comment.");
        comment.Body = r.Body.Trim();
        comment.EditedAt = Now;
        await db.SaveChangesAsync(ct);
        return new CommentDto(comment.Id, comment.TaskId,
            TaskProjections.ToRef(comment.AuthorId, comment.Author!.FullName, comment.Author.AvatarStorageKey != null),
            comment.Body, comment.CreatedAt, comment.EditedAt, true, true, comment.ParentCommentId);
    }

    public async Task DeleteCommentAsync(Guid commentId, CancellationToken ct)
    {
        var comment = await db.TaskComments.FirstOrDefaultAsync(c => c.Id == commentId && c.DeletedAt == null, ct)
                      ?? throw new NotFoundException("Comment");
        var (_, acc) = await access.RequireTaskAsync(comment.TaskId, ProjectPermission.View, ct, requireWritable: true);
        if (comment.AuthorId != currentUser.UserId && !acc.Has(ProjectPermission.Manage))
            throw new ForbiddenException("Only the author or a project manager can delete this comment.");
        comment.DeletedAt = Now; // soft delete keeps audit history
        await db.SaveChangesAsync(ct);
    }

    // ------------------------------------------------------------ attachments

    public async Task<IReadOnlyList<AttachmentDto>> ListAttachmentsAsync(Guid taskId, CancellationToken ct)
    {
        await access.RequireTaskAsync(taskId, ProjectPermission.View, ct);
        var rows = await db.TaskAttachments.AsNoTracking().Where(a => a.TaskId == taskId).OrderByDescending(a => a.CreatedAt).ThenBy(a => a.Id)
            .Select(a => new { a.Id, a.OriginalName, a.ContentType, a.Size, a.UploadedById, a.UploadedBy!.FullName, HasAvatar = a.UploadedBy.AvatarStorageKey != null, a.CreatedAt })
            .Take(500).ToListAsync(ct);
        return rows.Select(a => new AttachmentDto(a.Id, taskId, a.OriginalName, a.ContentType, a.Size,
            TaskProjections.ToRef(a.UploadedById, a.FullName, a.HasAvatar), a.CreatedAt, $"/api/v1/attachments/{a.Id}/download")).ToList();
    }

    public Task<AttachmentDto> UploadAttachmentAsync(Guid taskId, IFormFile file, CancellationToken ct) =>
        UploadAttachmentCoreAsync(taskId, null, file, ct);

    public async Task<AttachmentDto> UploadCommentAttachmentAsync(Guid commentId, IFormFile file, CancellationToken ct)
    {
        var comment = await db.TaskComments.AsNoTracking().FirstOrDefaultAsync(c => c.Id == commentId && c.DeletedAt == null, ct)
                      ?? throw new NotFoundException("Comment");
        return await UploadAttachmentCoreAsync(comment.TaskId, commentId, file, ct);
    }

    private async Task<AttachmentDto> UploadAttachmentCoreAsync(Guid taskId, Guid? commentId, IFormFile file, CancellationToken ct)
    {
        var (task, acc) = await access.RequireTaskAsync(taskId, ProjectPermission.Edit, ct, requireWritable: true);
        if (await db.TaskAttachments.CountAsync(a => a.TaskId == taskId, ct) >= 100)
            throw new BusinessRuleException("A task can have at most 100 attachments.", "too_many_attachments");
        var me = currentUser.UserId;
        await quota.EnsureWithinQuotaAsync(acc.WorkspaceId, me, file.Length, ct);
        var stored = await storage.SaveAsync(file, FileCategory.TaskAttachment, ct);
        var attachment = new TaskAttachment
        {
            Id = Guid.CreateVersion7(), TaskId = taskId, CommentId = commentId, StorageKey = stored.StorageKey, OriginalName = stored.OriginalName,
            ContentType = stored.ContentType, Size = stored.Size, UploadedById = me, CreatedAt = Now
        };
        db.TaskAttachments.Add(attachment);
        activity.Log(acc.WorkspaceId, task.ProjectId, taskId, ActivityTypes.AttachmentAdded, $"Attached \"{attachment.OriginalName}\"");
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch
        {
            await storage.DeleteAsync(stored.StorageKey, CancellationToken.None);
            throw;
        }
        var me2 = await db.Users.Where(u => u.Id == me).Select(u => new { u.FullName, HasAvatar = u.AvatarStorageKey != null }).FirstAsync(ct);
        return new AttachmentDto(attachment.Id, taskId, attachment.OriginalName, attachment.ContentType, attachment.Size,
            TaskProjections.ToRef(me, me2.FullName, me2.HasAvatar), attachment.CreatedAt, $"/api/v1/attachments/{attachment.Id}/download");
    }

    public async Task<(Stream Stream, string ContentType, string FileName)> DownloadAttachmentAsync(Guid attachmentId, CancellationToken ct)
    {
        var a = await db.TaskAttachments.AsNoTracking().FirstOrDefaultAsync(x => x.Id == attachmentId, ct)
                ?? throw new NotFoundException("Attachment");
        // Authorization goes through the parent task (and therefore project/workspace membership).
        await access.RequireTaskAsync(a.TaskId, ProjectPermission.View, ct);
        return (await storage.OpenReadAsync(a.StorageKey, ct), a.ContentType, a.OriginalName);
    }

    public async Task DeleteAttachmentAsync(Guid attachmentId, CancellationToken ct)
    {
        var a = await db.TaskAttachments.FirstOrDefaultAsync(x => x.Id == attachmentId, ct) ?? throw new NotFoundException("Attachment");
        var (task, acc) = await access.RequireTaskAsync(a.TaskId, ProjectPermission.Edit, ct, requireWritable: true);
        if (a.UploadedById != currentUser.UserId && !acc.Has(ProjectPermission.Manage))
            throw new ForbiddenException("Only the uploader or a project manager can delete this attachment.");
        db.TaskAttachments.Remove(a);
        activity.Log(acc.WorkspaceId, task.ProjectId, task.Id, ActivityTypes.AttachmentRemoved, $"Removed attachment \"{a.OriginalName}\"");
        await db.SaveChangesAsync(ct);
        await storage.DeleteAsync(a.StorageKey, ct);
    }

    // ------------------------------------------------------------ activity

    public async Task<PagedResult<TaskActivityDto>> ListActivityAsync(Guid taskId, PageQuery query, CancellationToken ct)
    {
        await access.RequireTaskAsync(taskId, ProjectPermission.View, ct);
        var page = await db.ActivityLogs.AsNoTracking().Where(a => a.TaskId == taskId)
            .OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id)
            .Select(a => new { a.Id, a.ActionType, a.Summary, a.ActorId, a.Actor!.FullName, HasAvatar = a.Actor.AvatarStorageKey != null, a.DetailsJson, a.CreatedAt })
            .ToPagedResultAsync(query, ct);
        return page.Map(a => new TaskActivityDto(a.Id, a.ActionType, a.Summary, TaskProjections.ToRef(a.ActorId, a.FullName, a.HasAvatar), a.DetailsJson, a.CreatedAt));
    }
}
