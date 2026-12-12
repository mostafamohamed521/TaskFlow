using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public class TaskListQuery : PageQuery
{
    public TaskItemStatus? Status { get; set; }
    public Priority? Priority { get; set; }
    public Guid? AssigneeId { get; set; }
    public Guid? ColumnId { get; set; }
    public DateOnly? DueFrom { get; set; }
    public DateOnly? DueTo { get; set; }
    public bool? Overdue { get; set; }
    public bool? Unassigned { get; set; }

    /// <summary>null/false = active tasks, true = archived tasks only.</summary>
    public bool? Archived { get; set; }
}
