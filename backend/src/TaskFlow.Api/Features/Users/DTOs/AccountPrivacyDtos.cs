using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Auth;

namespace TaskFlow.Api.Features.Users;

public sealed class DeleteAccountRequest
{
    [StringLength(128)] public string? CurrentPassword { get; set; }
    [StringLength(32)] public string? TwoFactorCode { get; set; }
    [StringLength(32)] public string? Confirmation { get; set; }
}

public sealed record ExportWorkspaceItem(Guid WorkspaceId, string Name, string Role, DateTime JoinedAt);
public sealed record ExportTaskItem(Guid TaskId, Guid ProjectId, string Title, string Status, DateTime CreatedAt);
public sealed record ExportTimeEntryItem(Guid Id, Guid ProjectId, Guid? TaskId, DateTime StartedAt, DateTime? EndedAt, long DurationSeconds, string? Description);

public sealed record AccountExportDto(
    DateTime ExportedAtUtc,
    UserProfileDto Profile,
    UserPreferencesDto Preferences,
    IReadOnlyList<ExportWorkspaceItem> Workspaces,
    IReadOnlyList<ExportTaskItem> CreatedTasks,
    IReadOnlyList<ExportTimeEntryItem> TimeEntries,
    IReadOnlyList<UserSessionDto> ActiveSessions);
