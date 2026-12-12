namespace TaskFlow.Api.Features.Kanban;

/// <summary>
/// Pure ordering rules for drag-and-drop (unit tested). Positions are always contiguous 0..n-1 per column,
/// so "position" sent by the client is simply the target index.
/// </summary>
public static class KanbanOrdering
{
    public sealed record MoveResult(IReadOnlyList<Guid> SourceOrder, IReadOnlyList<Guid> TargetOrder);

    /// <summary>
    /// Moves <paramref name="itemId"/> from <paramref name="sourceOrder"/> into <paramref name="targetOrder"/> at
    /// <paramref name="targetIndex"/> (clamped). When source and target are the same column pass the same list for both.
    /// </summary>
    public static MoveResult Move(IReadOnlyList<Guid> sourceOrder, IReadOnlyList<Guid> targetOrder, Guid itemId, int targetIndex, bool sameColumn)
    {
        if (sameColumn)
        {
            var list = sourceOrder.Where(id => id != itemId).ToList();
            list.Insert(Math.Clamp(targetIndex, 0, list.Count), itemId);
            return new MoveResult(list, list);
        }

        var source = sourceOrder.Where(id => id != itemId).ToList();
        var target = targetOrder.Where(id => id != itemId).ToList();
        target.Insert(Math.Clamp(targetIndex, 0, target.Count), itemId);
        return new MoveResult(source, target);
    }

    /// <summary>Returns the items re-numbered 0..n-1 in their current relative order (removes gaps/duplicates).</summary>
    public static IReadOnlyList<(Guid Id, int Position)> Normalize(IEnumerable<(Guid Id, int Position)> items) =>
        items.OrderBy(i => i.Position).ThenBy(i => i.Id).Select((i, index) => (i.Id, index)).ToList();

    /// <summary>True when <paramref name="proposed"/> is exactly a permutation of <paramref name="current"/>.</summary>
    public static bool IsPermutationOf(IReadOnlyCollection<Guid> proposed, IReadOnlyCollection<Guid> current) =>
        proposed.Count == current.Count && proposed.Distinct().Count() == proposed.Count && !proposed.Except(current).Any();
}
