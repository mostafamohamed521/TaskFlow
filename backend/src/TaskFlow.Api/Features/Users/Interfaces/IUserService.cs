using TaskFlow.Api.Features.Auth;

namespace TaskFlow.Api.Features.Users;

public interface IUserService
{
    Task<UserProfileDto> GetMeAsync(CancellationToken ct);
    Task<UserProfileDto> UpdateMeAsync(UpdateProfileRequest request, CancellationToken ct);
    Task RequestEmailChangeAsync(ChangeEmailRequest request, CancellationToken ct);
    Task<UserPreferencesDto> GetPreferencesAsync(CancellationToken ct);
    Task<UserPreferencesDto> UpdatePreferencesAsync(UpdatePreferencesRequest request, CancellationToken ct);
    Task<UserProfileDto> UploadAvatarAsync(IFormFile file, CancellationToken ct);
    Task DeleteAvatarAsync(CancellationToken ct);
    Task<(Stream Stream, string ContentType)> GetAvatarAsync(Guid userId, CancellationToken ct);
    Task<AccountExportDto> ExportMyDataAsync(StepUpRequest request, CancellationToken ct);
    Task DeleteMyAccountAsync(DeleteAccountRequest request, CancellationToken ct);
}
