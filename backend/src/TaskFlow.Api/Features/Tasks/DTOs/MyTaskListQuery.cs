using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class MyTaskListQuery : TaskListQuery
{
    public Guid? WorkspaceId { get; set; }
    public Guid? ProjectId { get; set; }

    /// <summary>Include Done/Cancelled tasks (default false).</summary>
    public bool IncludeCompleted { get; set; }
}
