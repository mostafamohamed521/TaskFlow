using TaskFlow.Api.Infrastructure.Identity;

namespace TaskFlow.Api.Features.Deliverables;

public sealed class DeliverableComment
{
    public Guid Id { get; set; }
    public Guid DeliverableId { get; set; }
    public Deliverable? Deliverable { get; set; }
    public Guid AuthorId { get; set; }
    public ApplicationUser? Author { get; set; }
    public string Body { get; set; } = string.Empty;
    public bool IsInternal { get; set; }
    public DateTime CreatedAt { get; set; }
}
