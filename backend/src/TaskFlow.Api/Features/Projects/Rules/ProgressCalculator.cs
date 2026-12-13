using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

/// <summary>Pure progress calculation (unit tested).</summary>
public static class ProgressCalculator
{
    /// <summary>Completed / (all tasks except cancelled) rounded down to a whole percent; 0 when there is nothing to do.</summary>
    public static int Percent(int completed, int totalExcludingCancelled)
    {
        if (totalExcludingCancelled <= 0) return 0;
        completed = Math.Clamp(completed, 0, totalExcludingCancelled);
        return (int)Math.Floor(completed * 100.0 / totalExcludingCancelled);
    }

    /// <summary>Task-level progress: Done = 100, Cancelled = 0, otherwise checklist ratio.</summary>
    public static int TaskPercent(TaskItemStatus status, int checklistDone, int checklistTotal) => status switch
    {
        TaskItemStatus.Done => 100,
        TaskItemStatus.Cancelled => 0,
        _ => Percent(checklistDone, checklistTotal)
    };
}
