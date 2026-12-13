using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.WebUtilities;

namespace TaskFlow.Api.Common.Security;

/// <summary>Cryptographically strong one-time tokens. Only the SHA-256 hash is ever persisted.</summary>
public static class SecureTokens
{
    public static string Create(int byteLength = 32) =>
        WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(byteLength));

    public static string Hash(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    /// <summary>Validates the shape of an incoming token before touching the database.</summary>
    public static bool LooksValid(string? token) =>
        !string.IsNullOrWhiteSpace(token) && token.Length is >= 20 and <= 200 &&
        token.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');
}

public static partial class TextNormalizer
{
    public static string NormalizeEmail(string email) => email.Trim().ToUpperInvariant();

    public static string CleanText(string value) => value.Trim();

    public static string? CleanOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    /// <summary>Creates a URL slug: lower-case ascii letters/digits separated by single dashes.</summary>
    public static string Slugify(string input, int maxLength = 80)
    {
        var normalized = input.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(normalized.Length);
        foreach (var c in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            sb.Append(char.IsAsciiLetterOrDigit(c) ? char.ToLowerInvariant(c) : '-');
        }
        var slug = MultiDash().Replace(sb.ToString(), "-").Trim('-');
        if (slug.Length > maxLength) slug = slug[..maxLength].Trim('-');
        return slug.Length == 0 ? "workspace" : slug;
    }

    /// <summary>j***@example.com — used for logs so that personal data is not written verbatim.</summary>
    public static string MaskEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return "(none)";
        var at = email.IndexOf('@');
        if (at <= 0) return "***";
        return $"{email[0]}***{email[at..]}";
    }

    [GeneratedRegex("-{2,}")]
    private static partial Regex MultiDash();
}
