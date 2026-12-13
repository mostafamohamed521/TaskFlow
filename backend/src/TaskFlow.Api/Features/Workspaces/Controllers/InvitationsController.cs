using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Auth;

namespace TaskFlow.Api.Features.Workspaces;

/// <summary>Invitee side of workspace invitations.</summary>
public sealed class InvitationsController(IInvitationService invitations) : ApiControllerBase
{
    /// <summary>Public preview for the accept page (masked e-mail, workspace name, role, status).</summary>
    [AllowAnonymous, EnableRateLimiting(AuthController.RateLimitPolicy)]
    [HttpGet("invitations/{token}")]
    public async Task<ActionResult<ApiResponse<InvitationPreviewDto>>> Preview(string token, CancellationToken ct) =>
        Success(await invitations.PreviewAsync(token, ct));

    [EnableRateLimiting(AuthController.RateLimitPolicy)]
    [HttpPost("invitations/{token}/accept")]
    public async Task<ActionResult<ApiResponse<AcceptInvitationResultDto>>> Accept(string token, CancellationToken ct) =>
        Success(await invitations.AcceptAsync(token, ct), "Invitation accepted.");

    [EnableRateLimiting(AuthController.RateLimitPolicy)]
    [HttpPost("invitations/{token}/reject")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> Reject(string token, CancellationToken ct)
    {
        await invitations.RejectAsync(token, ct);
        return Done("Invitation declined.");
    }

    /// <summary>Pending invitations addressed to the signed-in user's e-mail (onboarding screen).</summary>
    [HttpGet("users/me/invitations")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<MyInvitationDto>>>> Mine(CancellationToken ct) =>
        Success(await invitations.ListMineAsync(ct));

    [HttpPost("users/me/invitations/{invitationId:guid}/accept")]
    public async Task<ActionResult<ApiResponse<AcceptInvitationResultDto>>> AcceptMine(Guid invitationId, CancellationToken ct) =>
        Success(await invitations.AcceptMineAsync(invitationId, ct), "Invitation accepted.");

    [HttpPost("users/me/invitations/{invitationId:guid}/reject")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> RejectMine(Guid invitationId, CancellationToken ct)
    {
        await invitations.RejectMineAsync(invitationId, ct);
        return Done("Invitation declined.");
    }
}
