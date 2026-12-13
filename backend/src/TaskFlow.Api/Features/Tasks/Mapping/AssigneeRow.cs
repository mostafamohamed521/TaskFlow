using System.Linq.Expressions;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

/// <summary>SQL-side projection rows shared by task lists, My Tasks and the Kanban board (no N+1).</summary>
public sealed class AssigneeRow
{
    public Guid UserId { get; init; }
    public string FullName { get; init; } = "";
    public bool HasAvatar { get; init; }
}
