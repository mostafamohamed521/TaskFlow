using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class CommentRequest
{
    [Required, StringLength(5000, MinimumLength = 1)] public string Body { get; set; } = string.Empty;
    public Guid? ParentCommentId { get; set; }
}
