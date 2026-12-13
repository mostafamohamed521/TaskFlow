using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Deliverables;

public sealed class ChangeRequest
{
    public Guid Id { get; set; }
    public Guid DeliverableId { get; set; }
    public Deliverable? Deliverable { get; set; }
    public Guid? DeliverableVersionId { get; set; }
    public Guid? ReviewId { get; set; }
    public Guid OpenedById { get; set; }
    public ApplicationUser? OpenedBy { get; set; }
    public Guid? ClientId { get; set; }
    public string Title { get; set; } = string.Empty;
    public Priority Priority { get; set; } = Priority.Medium;
    public string Description { get; set; } = string.Empty;
    public ChangeRequestStatus Status { get; set; } = ChangeRequestStatus.Open;
    public string? ResolutionNote { get; set; }
    public Guid? ResolvedById { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
}
