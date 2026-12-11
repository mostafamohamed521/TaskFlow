using TaskFlow.Api.Domain;

namespace TaskFlow.Api.Modules.Gantt.Domain;

public sealed record GanttTaskSchedule(
    Guid TaskId,
    Guid ProjectId,
    string Title,
    DateOnly? StartDate,
    DateOnly? DueDate,
    int? ProgressPercent);

public static class GanttScheduleRules
{
    public static GanttTaskSchedule Validate(GanttTaskSchedule task)
    {
        ArgumentNullException.ThrowIfNull(task);

        if (task.TaskId == Guid.Empty || task.ProjectId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Task and project identifiers are required.");
        }

        if (string.IsNullOrWhiteSpace(task.Title))
        {
            throw new DomainRuleViolationException("Task title is required.");
        }

        if (task.StartDate.HasValue && task.DueDate.HasValue && task.StartDate > task.DueDate)
        {
            throw new DomainRuleViolationException("Task start date cannot be after its due date.");
        }

        if (task.ProgressPercent is < 0 or > 100)
        {
            throw new DomainRuleViolationException("Task progress must be between 0 and 100.");
        }

        return task with { Title = task.Title.Trim() };
    }
}
