using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Deliverables;

public sealed class Deliverable : IHasTimestamps, IHasRowVersion
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DeliverableStatus Status { get; set; } = DeliverableStatus.Draft;
    public Guid CreatedById { get; set; }
    public ApplicationUser? CreatedBy { get; set; }

    /// <summary>The version currently shown to clients. Null until first publish.</summary>
    public Guid? PublishedVersionId { get; set; }
    public DeliverableVersion? PublishedVersion { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public byte[] RowVersion { get; set; } = [];

    public List<DeliverableVersion> Versions { get; set; } = [];
}
