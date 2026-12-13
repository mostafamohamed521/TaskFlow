using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Auth;
using TaskFlow.Api.Infrastructure.Security;

namespace TaskFlow.Api.Features.Users;

public sealed class UsersController(IUserService users) : ApiControllerBase
{
    [HttpGet("users/me")]
    public async Task<ActionResult<ApiResponse<UserProfileDto>>> GetMe(CancellationToken ct) => Success(await users.GetMeAsync(ct));

    [HttpPatch("users/me")]
    public async Task<ActionResult<ApiResponse<UserProfileDto>>> UpdateMe(UpdateProfileRequest request, CancellationToken ct) =>
        Success(await users.UpdateMeAsync(request, ct), "Profile updated.");

    /// <summary>Starts an e-mail change (step-up re-authentication; confirmation link sent to the new address).</summary>
    [EnableRateLimiting(AuthController.RateLimitPolicy)]
    [ServiceFilter(typeof(AuthAccountRateLimitFilter))]
    [HttpPost("users/me/email")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> ChangeEmail(ChangeEmailRequest request, CancellationToken ct)
    {
        await users.RequestEmailChangeAsync(request, ct);
        return Done("If the address can be used, a confirmation link has been sent to it.");
    }

    [HttpGet("users/me/preferences")]
    public async Task<ActionResult<ApiResponse<UserPreferencesDto>>> GetPreferences(CancellationToken ct) =>
        Success(await users.GetPreferencesAsync(ct));

    [HttpPut("users/me/preferences")]
    public async Task<ActionResult<ApiResponse<UserPreferencesDto>>> UpdatePreferences(UpdatePreferencesRequest request, CancellationToken ct) =>
        Success(await users.UpdatePreferencesAsync(request, ct), "Preferences saved.");

    /// <summary>Multipart upload (field <c>file</c>): PNG/JPEG/GIF/WebP, max 5 MB by default.</summary>
    [HttpPut("users/me/avatar")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<UserProfileDto>>> UploadAvatar(IFormFile file, CancellationToken ct) =>
        Success(await users.UploadAvatarAsync(file, ct), "Avatar updated.");

    [HttpDelete("users/me/avatar")]
    public async Task<IActionResult> DeleteAvatar(CancellationToken ct)
    {
        await users.DeleteAvatarAsync(ct);
        return NoContent();
    }

    [HttpGet("users/{userId:guid}/avatar")]
    [Produces("image/png", "image/jpeg", "image/gif", "image/webp", "application/json")]
    public async Task<IActionResult> GetAvatar(Guid userId, CancellationToken ct)
    {
        var (stream, contentType) = await users.GetAvatarAsync(userId, ct);
        Response.Headers.CacheControl = "private, max-age=300";
        return File(stream, contentType);
    }

    /// <summary>Personal data export (GDPR Art. 20) protected by step-up authentication.</summary>
    [EnableRateLimiting(AuthController.RateLimitPolicy)]
    [HttpPost("users/me/export")]
    public async Task<ActionResult<ApiResponse<AccountExportDto>>> ExportMyData(StepUpRequest request, CancellationToken ct) =>
        Success(await users.ExportMyDataAsync(request, ct), "Personal data exported.");

    /// <summary>Safe account deletion and PII anonymisation (GDPR Art. 17) protected by step-up authentication.</summary>
    [EnableRateLimiting(AuthController.RateLimitPolicy)]
    [HttpPost("users/me/delete")]
    public async Task<ActionResult<ApiResponse<MessageResult>>> DeleteAccount(DeleteAccountRequest request, CancellationToken ct)
    {
        await users.DeleteMyAccountAsync(request, ct);
        return Done("Your account has been deleted and personal data anonymised.");
    }
}
