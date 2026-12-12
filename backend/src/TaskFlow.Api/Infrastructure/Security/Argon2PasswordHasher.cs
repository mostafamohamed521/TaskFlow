using System.Security.Cryptography;
using System.Text;
using Konscious.Security.Cryptography;
using Microsoft.AspNetCore.Identity;

namespace TaskFlow.Api.Infrastructure.Identity;

/// <summary>
/// Argon2id password hasher (OWASP recommended parameters: m=19456 KiB, t=2, p=1).
/// Transparently verifies legacy ASP.NET Identity PBKDF2 hashes and requests a re-hash on login.
/// </summary>
public sealed class Argon2PasswordHasher : IPasswordHasher<ApplicationUser>
{
    private const string Prefix = "$argon2id$v=19$m=19456,t=2,p=1$";
    private const int MemorySizeKiB = 19456;
    private const int Iterations = 2;
    private const int Parallelism = 1;
    private const int SaltBytes = 16;
    private const int HashBytes = 32;

    private readonly PasswordHasher<ApplicationUser> _legacyFallback = new();

    public string HashPassword(ApplicationUser user, string password)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltBytes);
        var hash = ComputeArgon2id(password, salt, MemorySizeKiB, Iterations, Parallelism);
        return $"{Prefix}{Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    public PasswordVerificationResult VerifyHashedPassword(ApplicationUser user, string hashedPassword, string providedPassword)
    {
        if (string.IsNullOrEmpty(hashedPassword))
            return PasswordVerificationResult.Failed;

        if (!hashedPassword.StartsWith("$argon2id$", StringComparison.Ordinal))
        {
            var legacy = _legacyFallback.VerifyHashedPassword(user, hashedPassword, providedPassword);
            return legacy == PasswordVerificationResult.Success
                ? PasswordVerificationResult.SuccessRehashNeeded
                : legacy;
        }

        // Format: $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
        var parts = hashedPassword.Split('$', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length != 5 || parts[0] != "argon2id") return PasswordVerificationResult.Failed;

        if (!TryParseParams(parts[2], out var m, out var t, out var p))
            return PasswordVerificationResult.Failed;

        byte[] salt, expectedHash;
        try
        {
            salt = Convert.FromBase64String(parts[3]);
            expectedHash = Convert.FromBase64String(parts[4]);
        }
        catch (FormatException)
        {
            return PasswordVerificationResult.Failed;
        }

        var actualHash = ComputeArgon2id(providedPassword, salt, m, t, p, expectedHash.Length);
        if (!CryptographicOperations.FixedTimeEquals(actualHash, expectedHash))
            return PasswordVerificationResult.Failed;

        return m == MemorySizeKiB && t == Iterations && p == Parallelism
            ? PasswordVerificationResult.Success
            : PasswordVerificationResult.SuccessRehashNeeded;
    }

    private static byte[] ComputeArgon2id(string password, byte[] salt, int memoryKiB, int iterations, int parallelism, int length = HashBytes)
    {
        using var argon2 = new Argon2id(Encoding.UTF8.GetBytes(password))
        {
            Salt = salt,
            MemorySize = memoryKiB,
            Iterations = iterations,
            DegreeOfParallelism = parallelism
        };
        return argon2.GetBytes(length);
    }

    private static bool TryParseParams(string raw, out int m, out int t, out int p)
    {
        m = 0; t = 0; p = 0;
        foreach (var part in raw.Split(','))
        {
            if (part.StartsWith("m=", StringComparison.Ordinal) && int.TryParse(part[2..], out var mv)) m = mv;
            else if (part.StartsWith("t=", StringComparison.Ordinal) && int.TryParse(part[2..], out var tv)) t = tv;
            else if (part.StartsWith("p=", StringComparison.Ordinal) && int.TryParse(part[2..], out var pv)) p = pv;
        }
        return m is > 0 and <= 1_048_576 && t is > 0 and <= 32 && p is > 0 and <= 16;
    }
}
