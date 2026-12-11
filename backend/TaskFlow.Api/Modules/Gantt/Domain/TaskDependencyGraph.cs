namespace TaskFlow.Api.Modules.Gantt.Domain;

public enum TaskDependencyType
{
    FinishToStart,
    StartToStart
}

public enum DependencyValidationCode
{
    Valid,
    InvalidProject,
    MissingTask,
    CrossProjectTask,
    SelfDependency,
    Duplicate,
    Cycle,
    InvalidType
}

public sealed record TaskDependencyData(
    Guid ProjectId,
    Guid PredecessorTaskId,
    Guid SuccessorTaskId,
    TaskDependencyType Type);

public sealed record DependencyValidationResult(
    DependencyValidationCode Code,
    IReadOnlyList<Guid> CyclePath)
{
    public bool IsValid => Code == DependencyValidationCode.Valid;
}

/// <summary>
/// Pure directed-acyclic-graph validation. It does not read or persist project tasks.
/// </summary>
public static class TaskDependencyGraph
{
    public static DependencyValidationResult ValidateAddition(
        Guid projectId,
        Guid predecessorTaskId,
        Guid successorTaskId,
        TaskDependencyType type,
        IReadOnlyCollection<GanttTaskSchedule> tasks,
        IReadOnlyCollection<TaskDependencyData> existingDependencies)
    {
        ArgumentNullException.ThrowIfNull(tasks);
        ArgumentNullException.ThrowIfNull(existingDependencies);

        if (projectId == Guid.Empty)
        {
            return Result(DependencyValidationCode.InvalidProject);
        }

        if (!Enum.IsDefined(type))
        {
            return Result(DependencyValidationCode.InvalidType);
        }

        if (predecessorTaskId == Guid.Empty || successorTaskId == Guid.Empty)
        {
            return Result(DependencyValidationCode.MissingTask);
        }

        var taskById = tasks
            .GroupBy(task => task.TaskId)
            .ToDictionary(group => group.Key, group => group.First());

        if (!taskById.TryGetValue(predecessorTaskId, out var predecessor)
            || !taskById.TryGetValue(successorTaskId, out var successor))
        {
            return Result(DependencyValidationCode.MissingTask);
        }

        if (predecessor.ProjectId != projectId || successor.ProjectId != projectId)
        {
            return Result(DependencyValidationCode.CrossProjectTask);
        }

        if (predecessorTaskId == successorTaskId)
        {
            return Result(DependencyValidationCode.SelfDependency);
        }

        var projectDependencies = existingDependencies
            .Where(dependency => dependency.ProjectId == projectId)
            .ToArray();

        if (projectDependencies.Any(dependency =>
                dependency.PredecessorTaskId == predecessorTaskId
                && dependency.SuccessorTaskId == successorTaskId))
        {
            return Result(DependencyValidationCode.Duplicate);
        }

        var path = FindPath(
            projectDependencies,
            startTaskId: successorTaskId,
            endTaskId: predecessorTaskId);

        if (path is not null)
        {
            return new DependencyValidationResult(
                DependencyValidationCode.Cycle,
                path.Append(successorTaskId).ToArray());
        }

        return Result(DependencyValidationCode.Valid);
    }

    private static IReadOnlyList<Guid>? FindPath(
        IReadOnlyCollection<TaskDependencyData> dependencies,
        Guid startTaskId,
        Guid endTaskId)
    {
        var successors = dependencies
            .GroupBy(dependency => dependency.PredecessorTaskId)
            .ToDictionary(
                group => group.Key,
                group => group.Select(dependency => dependency.SuccessorTaskId).Distinct().Order().ToArray());
        var visited = new HashSet<Guid>();
        var path = new List<Guid>();

        bool Visit(Guid current)
        {
            if (!visited.Add(current))
            {
                return false;
            }

            path.Add(current);
            if (current == endTaskId)
            {
                return true;
            }

            if (successors.TryGetValue(current, out var nextTasks))
            {
                foreach (var next in nextTasks)
                {
                    if (Visit(next))
                    {
                        return true;
                    }
                }
            }

            path.RemoveAt(path.Count - 1);
            return false;
        }

        return Visit(startTaskId) ? path.ToArray() : null;
    }

    private static DependencyValidationResult Result(DependencyValidationCode code)
    {
        return new DependencyValidationResult(code, Array.Empty<Guid>());
    }
}
