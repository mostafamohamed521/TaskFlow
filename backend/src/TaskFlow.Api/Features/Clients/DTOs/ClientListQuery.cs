using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

public sealed class ClientListQuery : PageQuery
{
    [Required] public Guid? WorkspaceId { get; set; }
    public ClientStatus? Status { get; set; }
}
