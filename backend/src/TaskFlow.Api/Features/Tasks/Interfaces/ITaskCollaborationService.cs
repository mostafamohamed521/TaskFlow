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

public interface ITaskCollaborationService
{
    Task<IReadOnlyList<UserRefDto>> AddAssigneeAsync(Guid taskId, Guid userId, CancellationToken ct);
    Task RemoveAssigneeAsync(Guid taskId, Guid userId, CancellationToken ct);

    Task<IReadOnlyList<ChecklistItemDto>> ListChecklistAsync(Guid taskId, CancellationToken ct);
    Task<ChecklistItemDto> AddChecklistItemAsync(Guid taskId, CreateChecklistItemRequest request, CancellationToken ct);
    Task<ChecklistItemDto> UpdateChecklistItemAsync(Guid taskId, Guid itemId, UpdateChecklistItemRequest request, CancellationToken ct);
    Task DeleteChecklistItemAsync(Guid taskId, Guid itemId, CancellationToken ct);
    Task<IReadOnlyList<ChecklistItemDto>> ReorderChecklistAsync(Guid taskId, ReorderChecklistRequest request, CancellationToken ct);

    Task<PagedResult<CommentDto>> ListCommentsAsync(Guid taskId, PageQuery query, CancellationToken ct);
    Task<CommentDto> AddCommentAsync(Guid taskId, CommentRequest request, CancellationToken ct);
    Task<CommentDto> EditCommentAsync(Guid commentId, CommentRequest request, CancellationToken ct);
    Task DeleteCommentAsync(Guid commentId, CancellationToken ct);

    Task<IReadOnlyList<AttachmentDto>> ListAttachmentsAsync(Guid taskId, CancellationToken ct);
    Task<AttachmentDto> UploadAttachmentAsync(Guid taskId, IFormFile file, CancellationToken ct);
    Task<AttachmentDto> UploadCommentAttachmentAsync(Guid commentId, IFormFile file, CancellationToken ct);
    Task<(Stream Stream, string ContentType, string FileName)> DownloadAttachmentAsync(Guid attachmentId, CancellationToken ct);
    Task DeleteAttachmentAsync(Guid attachmentId, CancellationToken ct);

    Task<PagedResult<TaskActivityDto>> ListActivityAsync(Guid taskId, PageQuery query, CancellationToken ct);
}
