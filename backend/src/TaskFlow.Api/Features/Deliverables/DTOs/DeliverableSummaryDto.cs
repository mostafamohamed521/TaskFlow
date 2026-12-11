using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

public sealed record DeliverableSummaryDto(
    Guid Id, Guid ProjectId, string Title, string? Description, DeliverableStatus Status,
    int? PublishedVersionNumber, DateTime? PublishedAt, int VersionCount, int OpenChangeRequests, DateTime UpdatedAt);
