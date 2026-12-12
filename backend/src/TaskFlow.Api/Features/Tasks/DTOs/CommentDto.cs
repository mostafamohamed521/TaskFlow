using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed record CommentDto(
    Guid Id, Guid TaskId, UserRefDto Author, string Body, DateTime CreatedAt, DateTime? EditedAt,
    bool CanEdit, bool CanDelete, Guid? ParentCommentId = null, IReadOnlyList<AttachmentDto>? Attachments = null);
