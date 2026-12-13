using System.Linq.Expressions;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

/// <summary>Status side effects (CompletedAt bookkeeping). Pure, unit tested.</summary>
public static class TaskStatusRules
{
    public static bool Apply(TaskItem task, TaskItemStatus newStatus, DateTime nowUtc)
    {
        if (task.Status == newStatus) return false;
        task.Status = newStatus;
        task.CompletedAt = newStatus == TaskItemStatus.Done ? nowUtc : null;
        return true;
    }
}
