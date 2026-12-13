using Microsoft.AspNetCore.Identity;
using OtpNet;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Infrastructure.Identity;

namespace TaskFlow.Api.Infrastructure.Security;

public static class TotpHelper
{
    public static bool VerifyCode(string? base32Secret, string? code)
    {
        if (string.IsNullOrWhiteSpace(base32Secret) || string.IsNullOrWhiteSpace(code))
            return false;
        var cleaned = new string(code.Where(char.IsDigit).ToArray());
        if (cleaned.Length != 6) return false;

        try
        {
            var bytes = Base32Encoding.ToBytes(base32Secret.Replace(" ", string.Empty));
            var totp = new Totp(bytes);
            return totp.VerifyTotp(cleaned, out _, new VerificationWindow(previous: 1, future: 1));
        }
        catch (Exception)
        {
            return false;
        }
    }

    public static string BuildOtpAuthUri(string email, string secretKey)
    {
        var issuer = Uri.EscapeDataString("TaskFlow");
        var label = Uri.EscapeDataString($"TaskFlow:{email}");
        var secret = Uri.EscapeDataString(secretKey.Replace(" ", string.Empty));
        return $"otpauth://totp/{label}?secret={secret}&issuer={issuer}&algorithm=SHA1&digits=6&period=30";
    }
}

public interface IStepUpAuthService
{
    Task VerifyAsync(ApplicationUser user, string? currentPassword, string? twoFactorCode, CancellationToken ct);
}

public sealed class StepUpAuthService(UserManager<ApplicationUser> userManager) : IStepUpAuthService
{
    public async Task VerifyAsync(ApplicationUser user, string? currentPassword, string? twoFactorCode, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(currentPassword) && string.IsNullOrWhiteSpace(twoFactorCode))
            throw new ForbiddenException("Re-authentication with your password or 2FA code is required for this action.", "step_up_required");

        if (!string.IsNullOrWhiteSpace(twoFactorCode) && user.TwoFactorEnabled)
        {
            var key = await userManager.GetAuthenticatorKeyAsync(user);
            if (!TotpHelper.VerifyCode(key, twoFactorCode))
                throw new ValidationAppException("twoFactorCode", "The two-factor verification code is invalid.");
            return;
        }

        if (string.IsNullOrWhiteSpace(currentPassword))
            throw new ForbiddenException("Please confirm your current password to continue.", "step_up_required");

        if (!await userManager.CheckPasswordAsync(user, currentPassword))
            throw new ValidationAppException("currentPassword", "The current password is incorrect.");
    }
}
