using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Projects;

public sealed class ProjectLabel
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Color { get; set; } = "#4CAF7B";
    public DateTime CreatedAt { get; set; }
}

public sealed class TaskLabel
{
    public Guid TaskId { get; set; }
    public TaskItem? Task { get; set; }
    public Guid LabelId { get; set; }
    public ProjectLabel? Label { get; set; }
}
