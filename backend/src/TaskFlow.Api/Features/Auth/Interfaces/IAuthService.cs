namespace TaskFlow.Api.Features.Auth;

public interface IAuthService
{
    Task RegisterAsync(RegisterRequest request, CancellationToken ct);
    Task VerifyEmailAsync(VerifyEmailRequest request, CancellationToken ct);
    Task ResendVerificationAsync(string email, CancellationToken ct);
    Task<LoginResultDto> LoginAsync(LoginRequest request, CancellationToken ct);
    Task<LoginResultDto> VerifyTwoFactorAsync(VerifyTwoFactorRequest request, CancellationToken ct);
    Task LogoutAsync();
    Task SignOutEverywhereAsync(CancellationToken ct);
    Task<SessionDto> GetSessionAsync(CancellationToken ct);
    Task ForgotPasswordAsync(string email, CancellationToken ct);
    Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken ct);
    Task ChangePasswordAsync(ChangePasswordRequest request, CancellationToken ct);
    Task ConfirmEmailChangeAsync(ConfirmEmailChangeRequest request, CancellationToken ct);
    Task<TwoFactorStatusDto> GetTwoFactorStatusAsync(CancellationToken ct);
    Task<TwoFactorSetupDto> BeginTwoFactorSetupAsync(CancellationToken ct);
    Task<RecoveryCodesDto> EnableTwoFactorAsync(EnableTwoFactorRequest request, CancellationToken ct);
    Task DisableTwoFactorAsync(StepUpRequest request, CancellationToken ct);
    Task<RecoveryCodesDto> RegenerateRecoveryCodesAsync(StepUpRequest request, CancellationToken ct);
    Task VerifyStepUpAsync(StepUpRequest request, CancellationToken ct);
    Task<IReadOnlyList<UserSessionDto>> ListSessionsAsync(CancellationToken ct);
    Task RevokeSessionAsync(Guid sessionId, CancellationToken ct);
    ExternalProvidersDto GetExternalProviders();
    Task<LoginResultDto> CompleteExternalLoginAsync(string email, string fullName, string provider, string providerKey, CancellationToken ct);
    CsrfTokenDto IssueCsrfToken();
}
