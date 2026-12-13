using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;

namespace TaskFlow.Api.Features.Gantt;

/// <summary>Pure DAG checks for task dependencies (unit tested).</summary>
public static class DependencyGraph
{
    /// <summary>
    /// True when adding edge <paramref name="taskId"/> → <paramref name="dependsOnId"/> ("task depends on") would create a cycle,
    /// i.e. <paramref name="dependsOnId"/> already (transitively) depends on <paramref name="taskId"/>.
    /// </summary>
    public static bool WouldCreateCycle(IEnumerable<(Guid TaskId, Guid DependsOnId)> edges, Guid taskId, Guid dependsOnId)
    {
        if (taskId == dependsOnId) return true;
        var adjacency = edges.GroupBy(e => e.TaskId).ToDictionary(g => g.Key, g => g.Select(e => e.DependsOnId).ToList());
        var stack = new Stack<Guid>([dependsOnId]);
        var seen = new HashSet<Guid>();
        while (stack.Count > 0)
        {
            var current = stack.Pop();
            if (current == taskId) return true;
            if (!seen.Add(current)) continue;
            if (adjacency.TryGetValue(current, out var next)) foreach (var n in next) stack.Push(n);
        }
        return false;
    }
}
