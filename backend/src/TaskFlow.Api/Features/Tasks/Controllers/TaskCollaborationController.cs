using Microsoft.AspNetCore.Mvc;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.Tasks;

public sealed class TaskCollaborationController(ITaskCollaborationService collab) : ApiControllerBase
{
    [HttpPost("tasks/{taskId:guid}/assignees")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<UserRefDto>>>> AddAssignee(Guid taskId, AddAssigneeRequest request, CancellationToken ct) =>
        Success(await collab.AddAssigneeAsync(taskId, request.UserId!.Value, ct), "Assignee added.");

    [HttpDelete("tasks/{taskId:guid}/assignees/{userId:guid}")]
    public async Task<IActionResult> RemoveAssignee(Guid taskId, Guid userId, CancellationToken ct)
    {
        await collab.RemoveAssigneeAsync(taskId, userId, ct);
        return NoContent();
    }

    [HttpGet("tasks/{taskId:guid}/checklist")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ChecklistItemDto>>>> Checklist(Guid taskId, CancellationToken ct) =>
        Success(await collab.ListChecklistAsync(taskId, ct));

    [HttpPost("tasks/{taskId:guid}/checklist")]
    public async Task<ActionResult<ApiResponse<ChecklistItemDto>>> AddChecklistItem(Guid taskId, CreateChecklistItemRequest request, CancellationToken ct)
    {
        var dto = await collab.AddChecklistItemAsync(taskId, request, ct);
        return CreatedAt($"/api/v1/tasks/{taskId}/checklist/{dto.Id}", dto, "Checklist item added.");
    }

    [HttpPatch("tasks/{taskId:guid}/checklist/{itemId:guid}")]
    public async Task<ActionResult<ApiResponse<ChecklistItemDto>>> UpdateChecklistItem(Guid taskId, Guid itemId, UpdateChecklistItemRequest request, CancellationToken ct) =>
        Success(await collab.UpdateChecklistItemAsync(taskId, itemId, request, ct));

    [HttpDelete("tasks/{taskId:guid}/checklist/{itemId:guid}")]
    public async Task<IActionResult> DeleteChecklistItem(Guid taskId, Guid itemId, CancellationToken ct)
    {
        await collab.DeleteChecklistItemAsync(taskId, itemId, ct);
        return NoContent();
    }

    [HttpPost("tasks/{taskId:guid}/checklist/reorder")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ChecklistItemDto>>>> ReorderChecklist(Guid taskId, ReorderChecklistRequest request, CancellationToken ct) =>
        Success(await collab.ReorderChecklistAsync(taskId, request, ct));

    [HttpGet("tasks/{taskId:guid}/comments")]
    public async Task<ActionResult<ApiResponse<PagedResult<CommentDto>>>> Comments(Guid taskId, [FromQuery] PageQuery query, CancellationToken ct) =>
        Success(await collab.ListCommentsAsync(taskId, query, ct));

    [HttpPost("tasks/{taskId:guid}/comments")]
    public async Task<ActionResult<ApiResponse<CommentDto>>> AddComment(Guid taskId, CommentRequest request, CancellationToken ct)
    {
        var dto = await collab.AddCommentAsync(taskId, request, ct);
        return CreatedAt($"/api/v1/comments/{dto.Id}", dto, "Comment added.");
    }

    /// <summary>Author only.</summary>
    [HttpPatch("comments/{commentId:guid}")]
    public async Task<ActionResult<ApiResponse<CommentDto>>> EditComment(Guid commentId, CommentRequest request, CancellationToken ct) =>
        Success(await collab.EditCommentAsync(commentId, request, ct), "Comment updated.");

    /// <summary>Author or project manager.</summary>
    [HttpDelete("comments/{commentId:guid}")]
    public async Task<IActionResult> DeleteComment(Guid commentId, CancellationToken ct)
    {
        await collab.DeleteCommentAsync(commentId, ct);
        return NoContent();
    }

    [HttpGet("tasks/{taskId:guid}/attachments")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<AttachmentDto>>>> Attachments(Guid taskId, CancellationToken ct) =>
        Success(await collab.ListAttachmentsAsync(taskId, ct));

    /// <summary>Multipart upload (field <c>file</c>), max 20 MB by default; allow-listed types with content sniffing.</summary>
    [HttpPost("tasks/{taskId:guid}/attachments")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(21 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<AttachmentDto>>> Upload(Guid taskId, IFormFile file, CancellationToken ct)
    {
        var dto = await collab.UploadAttachmentAsync(taskId, file, ct);
        return CreatedAt(dto.DownloadUrl, dto, "File uploaded.");
    }

    [HttpPost("comments/{commentId:guid}/attachments")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(21 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<AttachmentDto>>> UploadCommentAttachment(Guid commentId, IFormFile file, CancellationToken ct)
    {
        var dto = await collab.UploadCommentAttachmentAsync(commentId, file, ct);
        return CreatedAt(dto.DownloadUrl, dto, "Comment attachment uploaded.");
    }

    [HttpGet("attachments/{attachmentId:guid}/download")]
    [Produces("application/octet-stream", "application/json")]
    public async Task<IActionResult> Download(Guid attachmentId, CancellationToken ct)
    {
        var (stream, type, name) = await collab.DownloadAttachmentAsync(attachmentId, ct);
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        Response.Headers.ContentSecurityPolicy = "default-src 'none'; sandbox";
        return File(stream, type, name);
    }

    [HttpDelete("attachments/{attachmentId:guid}")]
    public async Task<IActionResult> DeleteAttachment(Guid attachmentId, CancellationToken ct)
    {
        await collab.DeleteAttachmentAsync(attachmentId, ct);
        return NoContent();
    }

    [HttpGet("tasks/{taskId:guid}/activity")]
    public async Task<ActionResult<ApiResponse<PagedResult<TaskActivityDto>>>> Activity(Guid taskId, [FromQuery] PageQuery query, CancellationToken ct) =>
        Success(await collab.ListActivityAsync(taskId, query, ct));
}
