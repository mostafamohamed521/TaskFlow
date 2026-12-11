using TaskFlow.Api.Common.Interfaces;

namespace TaskFlow.Api.Features.Users;

/// <summary>One row per user (unique UserId). Holds UI and notification preferences.</summary>
public sealed class UserPreference : IHasTimestamps
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string TimeZone { get; set; } = "UTC";
    public string Currency { get; set; } = "USD";
    public string Language { get; set; } = "en";
    public ThemePreference Theme { get; set; } = ThemePreference.System;
    public DayOfWeek WeekStartsOn { get; set; } = DayOfWeek.Saturday;

    // Notification preferences (in-app). Email is only used for security / invitation mails.
    public bool NotifyTaskAssigned { get; set; } = true;
    public bool NotifyTaskComments { get; set; } = true;
    public bool NotifyInvitations { get; set; } = true;
    public bool NotifyDeliverables { get; set; } = true;
    public bool NotifyProjectMembership { get; set; } = true;

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
