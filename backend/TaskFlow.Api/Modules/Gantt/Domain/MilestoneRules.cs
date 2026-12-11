using TaskFlow.Api.Domain;

namespace TaskFlow.Api.Modules.Gantt.Domain;

public enum MilestoneStatus
{
    Upcoming,
    InProgress,
    Completed
}

public enum MilestoneVisibility
{
    Internal,
    ClientShared
}

public sealed record MilestoneData(
    Guid ProjectId,
    string Title,
    string? Description,
    DateOnly DueDate,
    MilestoneStatus Status,
    MilestoneVisibility Visibility,
    IReadOnlyCollection<Guid> LinkedTaskIds);

public static class MilestoneRules
{
    public const int TitleMaxLength = 80;
    public const int DescriptionMaxLength = 160;

    public static MilestoneData Validate(MilestoneData milestone, IReadOnlySet<Guid> projectTaskIds)
    {
        ArgumentNullException.ThrowIfNull(milestone);
        ArgumentNullException.ThrowIfNull(projectTaskIds);

        if (milestone.ProjectId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Project identifier is required.");
        }

        var title = milestone.Title?.Trim();
        if (string.IsNullOrEmpty(title) || title.Length > TitleMaxLength)
        {
            throw new DomainRuleViolationException($"Milestone title is required and must not exceed {TitleMaxLength} characters.");
        }

        if ((milestone.Description?.Length ?? 0) > DescriptionMaxLength)
        {
            throw new DomainRuleViolationException($"Milestone description must not exceed {DescriptionMaxLength} characters.");
        }

        if (!Enum.IsDefined(milestone.Status) || !Enum.IsDefined(milestone.Visibility))
        {
            throw new DomainRuleViolationException("Milestone status or visibility is invalid.");
        }

        if (milestone.LinkedTaskIds is null || milestone.LinkedTaskIds.Any(id => id == Guid.Empty))
        {
            throw new DomainRuleViolationException("Linked task identifiers must be valid.");
        }

        if (milestone.LinkedTaskIds.Count != milestone.LinkedTaskIds.Distinct().Count())
        {
            throw new DomainRuleViolationException("A task cannot be linked to a milestone more than once.");
        }

        if (milestone.LinkedTaskIds.Any(id => !projectTaskIds.Contains(id)))
        {
            throw new DomainRuleViolationException("Only tasks in the milestone's project can be linked.");
        }

        return milestone with { Title = title, Description = milestone.Description?.Trim() };
    }
}
