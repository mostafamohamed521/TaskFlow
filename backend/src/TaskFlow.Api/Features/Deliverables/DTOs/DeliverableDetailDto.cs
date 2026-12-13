using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

public sealed record DeliverableDetailDto(
    Guid Id, Guid ProjectId, string ProjectName, string Title, string? Description, DeliverableStatus Status,
    DeliverableViewer Viewer, Guid? PublishedVersionId, IReadOnlyList<DeliverableVersionDto> Versions,
    IReadOnlyList<DeliverableReviewDto> Reviews, IReadOnlyList<ChangeRequestDto> ChangeRequests,
    bool CanEdit, bool CanPublish, bool CanReview, string? CreatedByName, DateTime CreatedAt, DateTime UpdatedAt, string? RowVersion);
