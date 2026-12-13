using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

/// <summary>PATCH semantics (null = unchanged; clear* flags null a value). Status/column changes use dedicated endpoints.</summary>
public sealed class UpdateTaskRequest
{
    [StringLength(200, MinimumLength = 1)] public string? Title { get; set; }
    [StringLength(8000)] public string? Description { get; set; }
    public Priority? Priority { get; set; }
    public DateOnly? StartDate { get; set; }
    public DateOnly? DueDate { get; set; }
    public bool ClearStartDate { get; set; }
    public bool ClearDueDate { get; set; }
    [Range(0, 100_000)] public int? EstimateMinutes { get; set; }
    public bool ClearEstimate { get; set; }
    public Guid? MilestoneId { get; set; }
    public bool ClearMilestone { get; set; }
    public string? RowVersion { get; set; }
}
