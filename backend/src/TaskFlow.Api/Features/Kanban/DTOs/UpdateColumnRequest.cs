using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

public sealed class UpdateColumnRequest
{
    [StringLength(60, MinimumLength = 1)] public string? Name { get; set; }
    public TaskItemStatus? MappedStatus { get; set; }
    public bool ClearMappedStatus { get; set; }
    [Range(1, 1000)] public int? WipLimit { get; set; }
    public bool ClearWipLimit { get; set; }
    public bool? EnforceWipLimit { get; set; }
    [RegularExpression("^#[0-9A-Fa-f]{6}$", ErrorMessage = "Color must be a 6-digit hex code such as #4CAF7B.")]
    public string? Color { get; set; }
    public bool ClearColor { get; set; }
    public bool? IsDefault { get; set; }
    [Range(0, 1000)] public int? Position { get; set; }
}
