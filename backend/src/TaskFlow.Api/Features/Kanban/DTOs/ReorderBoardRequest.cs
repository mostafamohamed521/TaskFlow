using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Kanban;

/// <summary>
/// Atomic board save. <c>columnOrder</c> (optional) must list every column of the project.
/// <c>columns</c> lists complete card orders for every column touched; a card listed in a column moves there.
/// If the server state of a listed column contains cards the client did not send, the request is rejected with 409 (stale board).
/// </summary>
public sealed class ReorderBoardRequest
{
    [MaxLength(50)] public List<Guid>? ColumnOrder { get; set; }
    [MaxLength(50)] public List<ReorderColumnEntry>? Columns { get; set; }
}
