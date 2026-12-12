using Microsoft.AspNetCore.Identity;

namespace TaskFlow.Api.Infrastructure.Identity;

/// <summary>ASP.NET Core Identity user with a GUID key. Workspace roles are NOT stored here (they are per workspace).</summary>
public sealed class ApplicationUser : IdentityUser<Guid>
{
    public const int FullNameMaxLength = 100;

    public string FullName { get; set; } = string.Empty;
    public string? JobTitle { get; set; }
    public string? AvatarStorageKey { get; set; }
    public string? AvatarContentType { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? LastLoginAt { get; set; }
    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }
}
