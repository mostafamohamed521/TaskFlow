using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Calendar;

/// <summary>User-created calendar event, distinct from task/project due dates (which are projected, not stored).</summary>
public sealed class CalendarEvent : IHasTimestamps
{
    public Guid Id { get; set; }
    public Guid WorkspaceId { get; set; }
    public Workspace? Workspace { get; set; }
    public Guid? ProjectId { get; set; }
    public Project? Project { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Location { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public bool AllDay { get; set; }
    public CalendarEventVisibility Visibility { get; set; } = CalendarEventVisibility.Workspace;
    public Guid CreatedById { get; set; }
    public ApplicationUser? CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
