using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Auth;

public sealed record LoginResultDto(
    AuthUserDto? User,
    string CsrfToken,
    bool RequiresTwoFactor = false,
    string? TwoFactorToken = null,
    bool RequiresTwoFactorSetup = false);
