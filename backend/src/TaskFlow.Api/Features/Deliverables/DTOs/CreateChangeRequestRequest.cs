using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Deliverables;

public sealed class CreateChangeRequestRequest
{
    [StringLength(200)] public string? Title { get; set; }
    public Priority? Priority { get; set; }
    [Required, StringLength(5000, MinimumLength = 3)] public string Description { get; set; } = string.Empty;
    public Guid? VersionId { get; set; }
}
