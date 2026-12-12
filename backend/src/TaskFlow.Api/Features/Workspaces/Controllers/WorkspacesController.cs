using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Auth;

namespace TaskFlow.Api.Features.Workspaces;

public sealed class WorkspacesController(IWorkspaceService workspaces, IInvitationService invitations) : ApiControllerBase
{
    /// <summary>My Workspaces: only workspaces the caller belongs to.</summary>
    [HttpGet("workspaces")]
    public async Task<ActionResult<ApiResponse<PagedResult<WorkspaceSummaryDto>>>> List([FromQuery] WorkspaceListQuery query, CancellationToken ct) =>
        Success(await workspaces.ListAsync(query, ct));

    /// <summary>Creates the workspace and the caller's Owner membership atomically.</summary>
    [HttpPost("workspaces")]
    public async Task<ActionResult<ApiResponse<WorkspaceDetailDto>>> Create(CreateWorkspaceRequest request, CancellationToken ct)
    {
        var dto = await workspaces.CreateAsync(request, ct);
        return CreatedAt($"/api/v1/workspaces/{dto.Id}", dto, "Workspace created.");
    }

    [HttpGet("workspaces/{id:guid}")]
    public async Task<ActionResult<ApiResponse<WorkspaceDetailDto>>> Get(Guid id, CancellationToken ct) =>
        Success(await workspaces.GetAsync(id, ct));

    [HttpPatch("workspaces/{id:guid}")]
    public async Task<ActionResult<ApiResponse<WorkspaceDetailDto>>> Update(Guid id, UpdateWorkspaceRequest request, CancellationToken ct) =>
        Success(await workspaces.UpdateAsync(id, request, ct), "Workspace updated.");

    [HttpPost("workspaces/{id:guid}/archive")]
    public async Task<ActionResult<ApiResponse<WorkspaceDetailDto>>> Archive(Guid id, CancellationToken ct) =>
        Success(await workspaces.ArchiveAsync(id, ct), "Workspace archived.");

    [HttpPost("workspaces/{id:guid}/restore")]
    public async Task<ActionResult<ApiResponse<WorkspaceDetailDto>>> Restore(Guid id, CancellationToken ct) =>
        Success(await workspaces.RestoreAsync(id, ct), "Workspace restored.");

    [HttpGet("workspaces/{id:guid}/overview")]
    public async Task<ActionResult<ApiResponse<WorkspaceOverviewDto>>> Overview(Guid id, CancellationToken ct) =>
        Success(await workspaces.GetOverviewAsync(id, ct));

    [HttpGet("workspaces/{id:guid}/activity")]
    public async Task<ActionResult<ApiResponse<PagedResult<ActivityDto>>>> Activity(Guid id, [FromQuery] PageQuery query, CancellationToken ct) =>
        Success(await workspaces.GetActivityAsync(id, query, ct));

    [HttpGet("workspaces/{id:guid}/members")]
    public async Task<ActionResult<ApiResponse<PagedResult<WorkspaceMemberDto>>>> Members(Guid id, [FromQuery] MemberListQuery query, CancellationToken ct) =>
        Success(await workspaces.ListMembersAsync(id, query, ct));

    /// <summary>Change a member's role (Admin/Member/Viewer). Owner changes only through transfer-ownership.</summary>
    [HttpPatch("workspaces/{id:guid}/members/{userId:guid}")]
    public async Task<ActionResult<ApiResponse<WorkspaceMemberDto>>> UpdateMember(Guid id, Guid userId, UpdateMemberRoleRequest request, CancellationToken ct) =>
        Success(await workspaces.UpdateMemberRoleAsync(id, userId, request, ct), "Member updated.");

    /// <summary>Remove a member (or leave, when userId is the caller). The owner can never be removed.</summary>
    [HttpDelete("workspaces/{id:guid}/members/{userId:guid}")]
    public async Task<IActionResult> RemoveMember(Guid id, Guid userId, CancellationToken ct)
    {
        await workspaces.RemoveMemberAsync(id, userId, ct);
        return NoContent();
    }

    [HttpPost("workspaces/{id:guid}/transfer-ownership")]
    public async Task<ActionResult<ApiResponse<WorkspaceDetailDto>>> TransferOwnership(Guid id, TransferOwnershipRequest request, CancellationToken ct) =>
        Success(await workspaces.TransferOwnershipAsync(id, request, ct), "Ownership transferred.");

    [HttpPut("workspaces/{id:guid}/icon")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<WorkspaceDetailDto>>> UploadIcon(Guid id, IFormFile file, CancellationToken ct) =>
        Success(await workspaces.UploadIconAsync(id, file, ct), "Icon updated.");

    [HttpDelete("workspaces/{id:guid}/icon")]
    public async Task<IActionResult> DeleteIcon(Guid id, CancellationToken ct)
    {
        await workspaces.DeleteIconAsync(id, ct);
        return NoContent();
    }

    [HttpGet("workspaces/{id:guid}/icon")]
    [Produces("image/png", "image/jpeg", "image/gif", "image/webp", "application/json")]
    public async Task<IActionResult> GetIcon(Guid id, CancellationToken ct)
    {
        var (stream, type) = await workspaces.GetIconAsync(id, ct);
        Response.Headers.CacheControl = "private, max-age=300";
        return File(stream, type);
    }

    // ------------------------------------------------------------ invitations (workspace side)

    [HttpGet("workspaces/{id:guid}/invitations")]
    public async Task<ActionResult<ApiResponse<PagedResult<InvitationDto>>>> Invitations(Guid id, [FromQuery] InvitationListQuery query, CancellationToken ct) =>
        Success(await invitations.ListAsync(id, query, ct));

    [HttpPost("workspaces/{id:guid}/invitations")]
    public async Task<ActionResult<ApiResponse<InvitationDto>>> Invite(Guid id, CreateInvitationRequest request, CancellationToken ct)
    {
        var dto = await invitations.CreateAsync(id, request, ct);
        return CreatedAt($"/api/v1/workspaces/{id}/invitations/{dto.Id}", dto, "Invitation sent.");
    }

    /// <summary>Issues a new token (the old link stops working) and extends the expiry.</summary>
    [HttpPost("workspaces/{id:guid}/invitations/{invitationId:guid}/resend")]
    public async Task<ActionResult<ApiResponse<InvitationDto>>> Resend(Guid id, Guid invitationId, CancellationToken ct) =>
        Success(await invitations.ResendAsync(id, invitationId, ct), "Invitation re-sent.");

    /// <summary>Revokes a pending invitation.</summary>
    [HttpDelete("workspaces/{id:guid}/invitations/{invitationId:guid}")]
    public async Task<IActionResult> Revoke(Guid id, Guid invitationId, CancellationToken ct)
    {
        await invitations.RevokeAsync(id, invitationId, ct);
        return NoContent();
    }
}
