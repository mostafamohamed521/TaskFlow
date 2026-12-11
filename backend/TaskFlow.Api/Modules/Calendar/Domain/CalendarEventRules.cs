using TaskFlow.Api.Domain;

namespace TaskFlow.Api.Modules.Calendar.Domain;

public enum CalendarEventCategory
{
    Meeting,
    Deadline,
    Reminder,
    Other
}

public enum CalendarEventVisibility
{
    Workspace,
    Project
}

public sealed record CalendarEventData(
    Guid WorkspaceId,
    Guid? ProjectId,
    Guid OwnerUserId,
    string Title,
    string? Description,
    DateTimeOffset StartsAtUtc,
    DateTimeOffset EndsAtUtc,
    bool AllDay,
    CalendarEventCategory Category,
    CalendarEventVisibility Visibility);

public static class CalendarEventRules
{
    public const int TitleMaxLength = 120;
    public const int DescriptionMaxLength = 2_000;

    public static CalendarEventData Validate(CalendarEventData calendarEvent)
    {
        ArgumentNullException.ThrowIfNull(calendarEvent);

        if (calendarEvent.WorkspaceId == Guid.Empty || calendarEvent.OwnerUserId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Workspace and owner identifiers are required.");
        }

        if (calendarEvent.ProjectId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Project identifier must be omitted or valid.");
        }

        if (string.IsNullOrWhiteSpace(calendarEvent.Title)
            || calendarEvent.Title.Trim().Length > TitleMaxLength)
        {
            throw new DomainRuleViolationException($"Event title is required and must not exceed {TitleMaxLength} characters.");
        }

        if ((calendarEvent.Description?.Length ?? 0) > DescriptionMaxLength)
        {
            throw new DomainRuleViolationException($"Event description must not exceed {DescriptionMaxLength} characters.");
        }

        if (!Enum.IsDefined(calendarEvent.Category) || !Enum.IsDefined(calendarEvent.Visibility))
        {
            throw new DomainRuleViolationException("Event category or visibility is invalid.");
        }

        if (calendarEvent.Visibility == CalendarEventVisibility.Project && calendarEvent.ProjectId is null)
        {
            throw new DomainRuleViolationException("Project-visible events require a project.");
        }

        if (calendarEvent.EndsAtUtc.ToUniversalTime() <= calendarEvent.StartsAtUtc.ToUniversalTime())
        {
            throw new DomainRuleViolationException("Event end must be after its start.");
        }

        return calendarEvent with
        {
            Title = calendarEvent.Title.Trim(),
            Description = calendarEvent.Description?.Trim(),
            StartsAtUtc = calendarEvent.StartsAtUtc.ToUniversalTime(),
            EndsAtUtc = calendarEvent.EndsAtUtc.ToUniversalTime()
        };
    }
}
