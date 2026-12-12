using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Infrastructure.Identity;

namespace TaskFlow.Api.Infrastructure.Security;

public interface IBreachedPasswordChecker
{
    Task<bool> IsBreachedAsync(string password, CancellationToken ct = default);
}

/// <summary>
/// Checks passwords against Have I Been Pwned k-anonymity range API using only a 5-char SHA-1 prefix.
/// Fails open (returns false) if disabled or if the remote API is unreachable/offline.
/// </summary>
public sealed class HibpBreachedPasswordChecker(
    IHttpClientFactory httpFactory,
    IOptions<SecuritySettings> options,
    ILogger<HibpBreachedPasswordChecker> logger) : IBreachedPasswordChecker
{
    public async Task<bool> IsBreachedAsync(string password, CancellationToken ct = default)
    {
        if (!options.Value.CheckBreachedPasswords || string.IsNullOrEmpty(password))
            return false;

        var sha1Hex = Convert.ToHexString(SHA1.HashData(Encoding.UTF8.GetBytes(password)));
        var prefix = sha1Hex[..5];
        var suffix = sha1Hex[5..];

        try
        {
            var client = httpFactory.CreateClient("hibp");
            using var req = new HttpRequestMessage(HttpMethod.Get, $"https://api.pwnedpasswords.com/range/{prefix}");
            req.Headers.TryAddWithoutValidation("Add-Padding", "true");
            using var resp = await client.SendAsync(req, ct);
            if (!resp.IsSuccessStatusCode) return false;

            var body = await resp.Content.ReadAsStringAsync(ct);
            foreach (var line in body.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                var colon = line.IndexOf(':');
                if (colon <= 0) continue;
                if (string.Equals(line[..colon], suffix, StringComparison.OrdinalIgnoreCase))
                {
                    if (int.TryParse(line[(colon + 1)..], out var count) && count > 0)
                        return true;
                }
            }
            return false;
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            logger.LogDebug("HIBP breached-password check skipped (offline/timeout): {ErrorType}", ex.GetType().Name);
            return false;
        }
    }
}

/// <summary>
/// Enforces modern password policy: minimum length (default 12), no personal identifiers (e-mail/name),
/// and k-anonymity breached-password check without arbitrary character-class composition rules.
/// </summary>
public sealed class TaskFlowPasswordValidator(
    IOptions<SecuritySettings> options,
    IBreachedPasswordChecker breachedChecker) : IPasswordValidator<ApplicationUser>
{
    public async Task<IdentityResult> ValidateAsync(UserManager<ApplicationUser> manager, ApplicationUser user, string? password)
    {
        var errors = new List<IdentityError>();
        var minLen = Math.Max(8, options.Value.PasswordMinLength);
        if (string.IsNullOrEmpty(password) || password.Length < minLen)
        {
            errors.Add(new IdentityError
            {
                Code = "PasswordTooShort",
                Description = $"Password must be at least {minLen} characters long."
            });
            return IdentityResult.Failed([.. errors]);
        }

        if (ContainsPersonalInfo(password, user))
        {
            errors.Add(new IdentityError
            {
                Code = "PasswordContainsPersonalInfo",
                Description = "Password must not contain your e-mail address or name."
            });
        }

        if (await breachedChecker.IsBreachedAsync(password))
        {
            errors.Add(new IdentityError
            {
                Code = "PasswordBreached",
                Description = "This password has appeared in a known data breach. Choose a different passphrase."
            });
        }

        return errors.Count == 0 ? IdentityResult.Success : IdentityResult.Failed([.. errors]);
    }

    internal static bool ContainsPersonalInfo(string password, ApplicationUser user)
    {
        var lower = password.ToLowerInvariant();
        if (!string.IsNullOrWhiteSpace(user.Email))
        {
            var email = user.Email.Trim().ToLowerInvariant();
            if (lower.Contains(email, StringComparison.Ordinal)) return true;
            var at = email.IndexOf('@');
            if (at >= 3 && lower.Contains(email[..at], StringComparison.Ordinal)) return true;
        }
        if (!string.IsNullOrWhiteSpace(user.FullName))
        {
            foreach (var part in user.FullName.Split([' ', '.', '-', '_'], StringSplitOptions.RemoveEmptyEntries))
            {
                if (part.Length >= 3 && lower.Contains(part.ToLowerInvariant(), StringComparison.Ordinal))
                    return true;
            }
        }
        return false;
    }
}

public interface ICaptchaVerifier
{
    Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct);
}

public sealed class TurnstileCaptchaVerifier(
    IHttpClientFactory httpFactory,
    IOptions<SecuritySettings> options,
    ILogger<TurnstileCaptchaVerifier> logger) : ICaptchaVerifier
{
    public async Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct)
    {
        var cfg = options.Value.Captcha;
        if (!cfg.Enabled) return true;
        if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(cfg.SecretKey)) return false;

        try
        {
            var client = httpFactory.CreateClient("captcha");
            var endpoint = cfg.Provider.Equals("hCaptcha", StringComparison.OrdinalIgnoreCase)
                ? "https://hcaptcha.com/siteverify"
                : "https://challenges.cloudflare.com/turnstile/v0/siteverify";

            using var content = new FormUrlEncodedContent(new Dictionary<string, string?>
            {
                ["secret"] = cfg.SecretKey,
                ["response"] = token,
                ["remoteip"] = remoteIp
            }!);
            using var resp = await client.PostAsync(endpoint, content, ct);
            if (!resp.IsSuccessStatusCode) return false;
            using var doc = await JsonDocument.ParseAsync(await resp.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
            return doc.RootElement.TryGetProperty("success", out var ok) && ok.GetBoolean();
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning("CAPTCHA verification failed ({ErrorType})", ex.GetType().Name);
            return false;
        }
    }
}
