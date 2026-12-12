using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Auth;

public sealed record TwoFactorStatusDto(bool Enabled, int RecoveryCodesRemaining, bool EnforcedByWorkspace);

public sealed record TwoFactorSetupDto(string SharedKey, string OtpAuthUri);

public sealed record RecoveryCodesDto(IReadOnlyList<string> RecoveryCodes);

public sealed class EnableTwoFactorRequest
{
    [Required, StringLength(16, MinimumLength = 6)]
    public string Code { get; set; } = string.Empty;
}

public sealed class VerifyTwoFactorRequest
{
    [Required, StringLength(2000)]
    public string TwoFactorToken { get; set; } = string.Empty;

    [Required, StringLength(32, MinimumLength = 6)]
    public string Code { get; set; } = string.Empty;

    public bool IsRecoveryCode { get; set; }
    public bool RememberDevice { get; set; }
}

public sealed class StepUpRequest
{
    [StringLength(128)] public string? CurrentPassword { get; set; }
    [StringLength(32)] public string? TwoFactorCode { get; set; }
}

public sealed record UserSessionDto(
    Guid Id,
    string? UserAgent,
    string? IpPrefix,
    DateTime CreatedAt,
    DateTime LastSeenAt,
    DateTime ExpiresAt,
    bool IsCurrent);

public sealed record ExternalProvidersDto(bool GoogleEnabled);
