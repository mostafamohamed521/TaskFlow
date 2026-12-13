using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Auth;

public sealed class ChangePasswordRequest
{
    [Required, StringLength(128)] public string CurrentPassword { get; set; } = string.Empty;
    [Required, StringLength(128, MinimumLength = 1)] public string NewPassword { get; set; } = string.Empty;
    [Required, Compare(nameof(NewPassword), ErrorMessage = "Passwords do not match.")] public string ConfirmPassword { get; set; } = string.Empty;
    [StringLength(32)] public string? TwoFactorCode { get; set; }
}
