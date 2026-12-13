using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;

namespace TaskFlow.Api.Features.Workspaces;

public sealed class Workspace : IHasRowVersion, IHasTimestamps
{
    public Guid Id { get; set; }

    /// <summary>Exactly one owner. Changed only through the guarded transfer-ownership operation.</summary>
    public Guid OwnerId { get; set; }
    public ApplicationUser? Owner { get; set; }

    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public WorkspaceType Type { get; set; } = WorkspaceType.Team;
    public string? Description { get; set; }
    public string? IconStorageKey { get; set; }
    public string? IconContentType { get; set; }
    public string TimeZone { get; set; } = "UTC";
    public string Currency { get; set; } = "USD";
    public bool IsArchived { get; set; }
    public bool RequireTwoFactorForAdmins { get; set; }
    public DateTime? ArchivedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public byte[] RowVersion { get; set; } = [];

    public List<WorkspaceMember> Members { get; set; } = [];
}
