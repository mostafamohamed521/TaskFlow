using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.TimeTracking;

public sealed class TimeEntryListQuery : PageQuery
{
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
    public Guid? WorkspaceId { get; set; }
    public Guid? ProjectId { get; set; }
    public Guid? TaskId { get; set; }

    /// <summary>Another user's entries (workspace Owner/Admin only; requires workspaceId).</summary>
    public Guid? UserId { get; set; }

    /// <summary>All members' entries of the workspace (Owner/Admin only; requires workspaceId).</summary>
    public bool AllUsers { get; set; }
    public bool? IsBillable { get; set; }
}
