using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class MoveTaskProjectRequest
{
    [Required] public Guid? TargetProjectId { get; set; }
    public Guid? TargetColumnId { get; set; }
    public string? RowVersion { get; set; }
}

public sealed class SetTaskLabelsRequest
{
    [Required, MaxLength(20)] public List<Guid> LabelIds { get; set; } = [];
}

public sealed record TaskTemplateDto(
    Guid Id,
    Guid WorkspaceId,
    string Name,
    string Title,
    string? Description,
    Priority DefaultPriority,
    int? EstimateMinutes,
    IReadOnlyList<string> ChecklistItems,
    DateTime CreatedAt,
    DateTime UpdatedAt);

public sealed class CreateTaskTemplateRequest
{
    [Required, StringLength(100, MinimumLength = 2)] public string Name { get; set; } = string.Empty;
    [Required, StringLength(200, MinimumLength = 1)] public string Title { get; set; } = string.Empty;
    [StringLength(8000)] public string? Description { get; set; }
    public Priority? DefaultPriority { get; set; }
    [Range(0, 100_000)] public int? EstimateMinutes { get; set; }
    [MaxLength(50)] public List<string>? ChecklistItems { get; set; }
}

public sealed class UpdateTaskTemplateRequest
{
    [StringLength(100, MinimumLength = 2)] public string? Name { get; set; }
    [StringLength(200, MinimumLength = 1)] public string? Title { get; set; }
    [StringLength(8000)] public string? Description { get; set; }
    public Priority? DefaultPriority { get; set; }
    [Range(0, 100_000)] public int? EstimateMinutes { get; set; }
    public bool ClearEstimate { get; set; }
    [MaxLength(50)] public List<string>? ChecklistItems { get; set; }
}

public sealed class CreateFromTemplateRequest
{
    public Guid? ColumnId { get; set; }
    public Guid? MilestoneId { get; set; }
    public DateOnly? DueDate { get; set; }
}
