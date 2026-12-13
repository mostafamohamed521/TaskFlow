using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed class WorkspaceListQuery : PageQuery
{
    /// <summary>null/false = active only (default), true = archived only.</summary>
    public bool? Archived { get; set; }
    public WorkspaceType? Type { get; set; }
}
