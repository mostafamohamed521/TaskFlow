using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Ai;

public sealed class GenerateTasksRequest
{
    [StringLength(2500, MinimumLength = 10)]
    public string? Description { get; set; }
}

public sealed record AiTaskSuggestion(string Title, string Description, Priority Priority, decimal EstimatedHours);
public sealed record AiTaskGenerationResult(IReadOnlyList<AiTaskSuggestion> Tasks);
public sealed record AiProjectInsight(string Summary, string Health, IReadOnlyList<string> Risks, IReadOnlyList<string> NextActions);

public sealed class ApplyAiTasksRequest
{
    [Required, MinLength(1), MaxLength(15)]
    public List<AiTaskInput> Tasks { get; set; } = [];
}

public sealed class AiTaskInput
{
    [Required, StringLength(180, MinimumLength = 1)]
    public string Title { get; set; } = string.Empty;

    [StringLength(800)]
    public string Description { get; set; } = string.Empty;

    public Priority Priority { get; set; } = Priority.Medium;

    [Range(0.5, 160)]
    public decimal EstimatedHours { get; set; }
}
