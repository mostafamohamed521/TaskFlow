using TaskFlow.Api.Domain;

namespace TaskFlow.Api.Modules.TimeTracking.Domain;

public sealed record ProjectTaskEdge(Guid ProjectId, Guid PredecessorTaskId, Guid SuccessorTaskId);

public static class TaskDependencyCycleChecker
{
    public static bool HasCycleInProject(
        Guid projectId,
        IEnumerable<ProjectTaskEdge> edges)
    {
        ArgumentNullException.ThrowIfNull(edges);

        if (projectId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Project ID is required.");
        }

        Dictionary<Guid, List<Guid>> adjacency = [];

        foreach (ProjectTaskEdge edge in edges.Where(e => e.ProjectId == projectId))
        {
            if (edge.PredecessorTaskId == Guid.Empty || edge.SuccessorTaskId == Guid.Empty)
            {
                throw new DomainRuleViolationException("Dependency task IDs must not be empty.");
            }

            if (edge.PredecessorTaskId == edge.SuccessorTaskId)
            {
                return true;
            }

            if (!adjacency.TryGetValue(edge.PredecessorTaskId, out List<Guid>? nextList))
            {
                nextList = [];
                adjacency[edge.PredecessorTaskId] = nextList;
            }

            nextList.Add(edge.SuccessorTaskId);
        }

        HashSet<Guid> visited = [];
        HashSet<Guid> onCurrentStack = [];

        foreach (Guid node in adjacency.Keys)
        {
            if (DfsHasCycle(node, adjacency, visited, onCurrentStack))
            {
                return true;
            }
        }

        return false;
    }

    public static void EnsureAcyclicInProject(
        Guid projectId,
        IEnumerable<ProjectTaskEdge> edges)
    {
        if (HasCycleInProject(projectId, edges))
        {
            throw new DomainRuleViolationException($"Dependency cycle detected in project '{projectId}'.");
        }
    }

    private static bool DfsHasCycle(
        Guid current,
        Dictionary<Guid, List<Guid>> adjacency,
        HashSet<Guid> visited,
        HashSet<Guid> onCurrentStack)
    {
        if (onCurrentStack.Contains(current))
        {
            return true;
        }

        if (visited.Contains(current))
        {
            return false;
        }

        visited.Add(current);
        onCurrentStack.Add(current);

        if (adjacency.TryGetValue(current, out List<Guid>? neighbors))
        {
            foreach (Guid next in neighbors)
            {
                if (DfsHasCycle(next, adjacency, visited, onCurrentStack))
                {
                    return true;
                }
            }
        }

        onCurrentStack.Remove(current);
        return false;
    }
}