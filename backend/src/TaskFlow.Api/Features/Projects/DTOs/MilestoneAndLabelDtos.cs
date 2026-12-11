using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Projects;

public sealed record MilestoneDto(
    Guid Id,
    Guid ProjectId,
    string Title,
    string? Description,
    DateOnly? DueDate,
    MilestoneStatus Status,
    bool ShareWithClient,
    int TotalTasks,
    int CompletedTasks,
    int ProgressPercent,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    string RowVersion);

public sealed class CreateMilestoneRequest
{
    [Required, StringLength(200, MinimumLength = 2)] public string Title { get; set; } = string.Empty;
    [StringLength(4000)] public string? Description { get; set; }
    public DateOnly? DueDate { get; set; }
    public MilestoneStatus? Status { get; set; }
    public bool ShareWithClient { get; set; } = true;
}

public sealed class UpdateMilestoneRequest
{
    [StringLength(200, MinimumLength = 2)] public string? Title { get; set; }
    [StringLength(4000)] public string? Description { get; set; }
    public DateOnly? DueDate { get; set; }
    public bool ClearDueDate { get; set; }
    public MilestoneStatus? Status { get; set; }
    public bool? ShareWithClient { get; set; }
    public string? RowVersion { get; set; }
}

public sealed record LabelDto(Guid Id, Guid ProjectId, string Name, string Color, DateTime CreatedAt);

public sealed class CreateLabelRequest
{
    [Required, StringLength(40, MinimumLength = 1)] public string Name { get; set; } = string.Empty;
    [RegularExpression("^#[0-9A-Fa-f]{6}$", ErrorMessage = "Color must be a 6-digit hex code such as #4CAF7B.")]
    public string? Color { get; set; }
}
