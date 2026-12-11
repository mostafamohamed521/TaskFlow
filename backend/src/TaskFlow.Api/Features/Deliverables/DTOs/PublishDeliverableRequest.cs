using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

public sealed class PublishDeliverableRequest
{
    [Required] public Guid? VersionId { get; set; }
}
