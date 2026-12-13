using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Auth;

namespace TaskFlow.Api.Features.Clients;

public sealed class ClientsController(IClientService clients) : ApiControllerBase
{
    [HttpGet("clients")]
    public async Task<ActionResult<ApiResponse<PagedResult<ClientSummaryDto>>>> List([FromQuery] ClientListQuery query, CancellationToken ct) =>
        Success(await clients.ListAsync(query, ct));

    [HttpPost("clients")]
    public async Task<ActionResult<ApiResponse<ClientDetailDto>>> Create(CreateClientRequest request, CancellationToken ct)
    {
        var dto = await clients.CreateAsync(request, ct);
        return CreatedAt($"/api/v1/clients/{dto.Id}", dto, "Client created.");
    }

    [HttpGet("clients/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ClientDetailDto>>> Get(Guid id, CancellationToken ct) => Success(await clients.GetAsync(id, ct));

    /// <summary>Edit details; <c>status: "Archived"</c> immediately hides the portal from this client's users.</summary>
    [HttpPatch("clients/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ClientDetailDto>>> Update(Guid id, UpdateClientRequest request, CancellationToken ct) =>
        Success(await clients.UpdateAsync(id, request, ct), "Client updated.");

    [HttpPost("clients/{id:guid}/contacts")]
    public async Task<ActionResult<ApiResponse<ClientContactDto>>> AddContact(Guid id, ClientContactRequest request, CancellationToken ct)
    {
        var dto = await clients.AddContactAsync(id, request, ct);
        return CreatedAt($"/api/v1/clients/{id}/contacts/{dto.Id}", dto, "Contact added.");
    }

    [HttpPut("clients/{id:guid}/contacts/{contactId:guid}")]
    public async Task<ActionResult<ApiResponse<ClientContactDto>>> UpdateContact(Guid id, Guid contactId, ClientContactRequest request, CancellationToken ct) =>
        Success(await clients.UpdateContactAsync(id, contactId, request, ct), "Contact updated.");

    [HttpDelete("clients/{id:guid}/contacts/{contactId:guid}")]
    public async Task<IActionResult> DeleteContact(Guid id, Guid contactId, CancellationToken ct)
    {
        await clients.DeleteContactAsync(id, contactId, ct);
        return NoContent();
    }

    /// <summary>Invite a person to the client portal (hashed, expiring, single-use token). Re-inviting revokes the previous link.</summary>
    [HttpPost("clients/{id:guid}/invitations")]
    public async Task<ActionResult<ApiResponse<ClientInvitationDto>>> Invite(Guid id, InviteClientUserRequest request, CancellationToken ct)
    {
        var dto = await clients.InviteAsync(id, request, ct);
        return CreatedAt($"/api/v1/clients/{id}/invitations/{dto.Id}", dto, "Invitation sent.");
    }

    [HttpDelete("clients/{id:guid}/invitations/{invitationId:guid}")]
    public async Task<IActionResult> RevokeInvitation(Guid id, Guid invitationId, CancellationToken ct)
    {
        await clients.RevokeInvitationAsync(id, invitationId, ct);
        return NoContent();
    }

    /// <summary>Removes a person's portal access for this client (immediate).</summary>
    [HttpDelete("clients/{id:guid}/users/{userId:guid}")]
    public async Task<IActionResult> RemovePortalUser(Guid id, Guid userId, CancellationToken ct)
    {
        await clients.RemovePortalUserAsync(id, userId, ct);
        return NoContent();
    }

    [HttpGet("clients/{id:guid}/projects")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ClientProjectAccessDto>>>> ProjectAccess(Guid id, CancellationToken ct) =>
        Success(await clients.ListProjectAccessAsync(id, ct));

    /// <summary>Explicitly share a project of the same workspace with this client.</summary>
    [HttpPost("clients/{id:guid}/projects/{projectId:guid}/access")]
    public async Task<ActionResult<ApiResponse<ClientProjectAccessDto>>> Grant(Guid id, Guid projectId, CancellationToken ct)
    {
        var dto = await clients.GrantProjectAccessAsync(id, projectId, ct);
        return CreatedAt($"/api/v1/clients/{id}/projects", dto, "Project shared with client.");
    }

    [HttpDelete("clients/{id:guid}/projects/{projectId:guid}/access")]
    public async Task<IActionResult> Revoke(Guid id, Guid projectId, CancellationToken ct)
    {
        await clients.RevokeProjectAccessAsync(id, projectId, ct);
        return NoContent();
    }

    [AllowAnonymous, EnableRateLimiting(AuthController.RateLimitPolicy)]
    [HttpGet("client-invitations/{token}")]
    public async Task<ActionResult<ApiResponse<ClientInvitationPreviewDto>>> PreviewInvitation(string token, CancellationToken ct) =>
        Success(await clients.PreviewInvitationAsync(token, ct));

    [EnableRateLimiting(AuthController.RateLimitPolicy)]
    [HttpPost("client-invitations/{token}/accept")]
    public async Task<ActionResult<ApiResponse<AcceptClientInvitationResultDto>>> AcceptInvitation(string token, CancellationToken ct) =>
        Success(await clients.AcceptInvitationAsync(token, ct), "Client portal access granted.");

    [EnableRateLimiting(AuthController.RateLimitPolicy)]
    [HttpPost("client-invitations/{token}/reject")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> RejectInvitation(string token, CancellationToken ct)
    {
        await clients.RejectInvitationAsync(token, ct);
        return Done("Invitation declined.");
    }
}
