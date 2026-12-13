namespace TaskFlow.Api.Infrastructure.Identity;

/// <summary>Server-side record of an active cookie session so users can view and revoke devices.</summary>
public sealed class UserSession
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? UserAgent { get; set; }
    public string? IpPrefix { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime LastSeenAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public bool IsRevoked { get; set; }
    public DateTime? RevokedAt { get; set; }
}
