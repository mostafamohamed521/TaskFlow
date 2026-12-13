using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed class InvitationListQuery : PageQuery
{
    public InvitationStatus? Status { get; set; }
}
