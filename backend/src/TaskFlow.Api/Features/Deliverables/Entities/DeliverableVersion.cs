using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Deliverables;

/// <summary>Immutable uploaded file revision. VersionNumber is unique per deliverable.</summary>
public sealed class DeliverableVersion
{
    public Guid Id { get; set; }
    public Guid DeliverableId { get; set; }
    public Deliverable? Deliverable { get; set; }
    public int VersionNumber { get; set; }
    public string StorageKey { get; set; } = string.Empty;
    public string OriginalName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long Size { get; set; }
    public string? Notes { get; set; }
    public Guid UploadedById { get; set; }
    public ApplicationUser? UploadedBy { get; set; }
    public DateTime CreatedAt { get; set; }

    /// <summary>Set the first time this version is published. Only versions with a value are ever visible to clients.</summary>
    public DateTime? PublishedAt { get; set; }
}
