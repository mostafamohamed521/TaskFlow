using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

public sealed record DeliverableCommentDto(
    Guid Id,
    Guid DeliverableId,
    Guid AuthorId,
    string AuthorName,
    string? AuthorAvatarUrl,
    string Body,
    bool IsInternal,
    DateTime CreatedAt);

public sealed class CreateDeliverableCommentRequest
{
    [Required, StringLength(5000, MinimumLength = 1)] public string Body { get; set; } = string.Empty;
    public bool IsInternal { get; set; }
}
