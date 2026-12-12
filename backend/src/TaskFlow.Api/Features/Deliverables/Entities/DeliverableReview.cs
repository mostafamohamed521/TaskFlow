using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Deliverables;

/// <summary>Immutable review record tied to a specific published version and the authenticated reviewer.</summary>
public sealed class DeliverableReview
{
    public Guid Id { get; set; }
    public Guid DeliverableId { get; set; }
    public Deliverable? Deliverable { get; set; }
    public Guid DeliverableVersionId { get; set; }
    public DeliverableVersion? DeliverableVersion { get; set; }
    public Guid ReviewerUserId { get; set; }
    public ApplicationUser? Reviewer { get; set; }

    /// <summary>Client the reviewer acted for, or null for an internal review.</summary>
    public Guid? ClientId { get; set; }
    public ReviewDecision Decision { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; }
}
