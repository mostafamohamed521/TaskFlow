using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

public sealed record DeliverableReviewDto(
    Guid Id, Guid VersionId, int VersionNumber, Guid ReviewerUserId, string ReviewerName, string? ClientName,
    ReviewDecision Decision, string? Comment, DateTime CreatedAt);
