using TaskFlow.Api.Features.Deliverables;
using TaskFlow.Api.Features.Gantt;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;

namespace TaskFlow.UnitTests;

public class KanbanOrderingTests
{
    private static readonly Guid A = Guid.Parse("00000000-0000-0000-0000-00000000000a");
    private static readonly Guid B = Guid.Parse("00000000-0000-0000-0000-00000000000b");
    private static readonly Guid C = Guid.Parse("00000000-0000-0000-0000-00000000000c");
    private static readonly Guid X = Guid.Parse("00000000-0000-0000-0000-0000000000ff");

    [Fact]
    public void Move_within_same_column_reorders()
    {
        var r = KanbanOrdering.Move([A, B, C], [A, B, C], C, 0, sameColumn: true);
        Assert.Equal(new[] { C, A, B }, r.TargetOrder);
        Assert.Same(r.SourceOrder, r.TargetOrder);
    }

    [Fact]
    public void Move_across_columns_removes_from_source_and_inserts_in_target()
    {
        var r = KanbanOrdering.Move([A, B], [C], A, 1, sameColumn: false);
        Assert.Equal(new[] { B }, r.SourceOrder);
        Assert.Equal(new[] { C, A }, r.TargetOrder);
    }

    [Theory]
    [InlineData(-5, 0)]
    [InlineData(99, 2)]
    public void Target_index_is_clamped(int requested, int expectedIndex)
    {
        var r = KanbanOrdering.Move([X], [A, B], X, requested, sameColumn: false);
        Assert.Equal(expectedIndex, r.TargetOrder.ToList().IndexOf(X));
        Assert.Equal(3, r.TargetOrder.Count);
    }

    [Fact]
    public void Normalize_removes_gaps_and_duplicates_deterministically()
    {
        var result = KanbanOrdering.Normalize([(B, 5), (A, 5), (C, 1)]);
        Assert.Equal(new[] { (C, 0), (A, 1), (B, 2) }, result);
    }

    [Fact]
    public void Permutation_check_rejects_missing_extra_or_duplicate_ids()
    {
        Assert.True(KanbanOrdering.IsPermutationOf([B, A], [A, B]));
        Assert.False(KanbanOrdering.IsPermutationOf([A], [A, B]));
        Assert.False(KanbanOrdering.IsPermutationOf([A, A], [A, B]));
        Assert.False(KanbanOrdering.IsPermutationOf([A, X], [A, B]));
    }
}

public class ProgressAndStatusTests
{
    [Theory]
    [InlineData(0, 0, 0)]
    [InlineData(1, 3, 33)]
    [InlineData(2, 3, 66)]
    [InlineData(3, 3, 100)]
    [InlineData(5, 3, 100)]   // clamped
    [InlineData(-1, 3, 0)]    // clamped
    public void Percent(int done, int total, int expected) => Assert.Equal(expected, ProgressCalculator.Percent(done, total));

    [Theory]
    [InlineData(TaskItemStatus.Done, 0, 5, 100)]
    [InlineData(TaskItemStatus.Cancelled, 5, 5, 0)]
    [InlineData(TaskItemStatus.InProgress, 1, 4, 25)]
    [InlineData(TaskItemStatus.Todo, 0, 0, 0)]
    public void Task_percent(TaskItemStatus status, int done, int total, int expected) =>
        Assert.Equal(expected, ProgressCalculator.TaskPercent(status, done, total));

    [Fact]
    public void Status_rules_maintain_completed_at()
    {
        var now = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);
        var task = new TaskItem { Status = TaskItemStatus.InProgress };
        Assert.True(TaskStatusRules.Apply(task, TaskItemStatus.Done, now));
        Assert.Equal(now, task.CompletedAt);
        Assert.False(TaskStatusRules.Apply(task, TaskItemStatus.Done, now.AddHours(1)));   // no-op keeps original timestamp
        Assert.Equal(now, task.CompletedAt);
        Assert.True(TaskStatusRules.Apply(task, TaskItemStatus.InReview, now));
        Assert.Null(task.CompletedAt);
    }
}

public class TimerMathTests
{
    private static readonly DateTime T0 = new(2026, 12, 10, 8, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Running_timer_adds_current_segment_to_accumulated() =>
        Assert.Equal(600 + 90, TimerMath.Elapsed(600, T0, T0.AddSeconds(90.9)));

    [Fact]
    public void Paused_timer_returns_accumulated_only() =>
        Assert.Equal(600, TimerMath.Elapsed(600, null, T0.AddHours(5)));

    [Fact]
    public void Clock_skew_never_produces_negative_time() =>
        Assert.Equal(10, TimerMath.Elapsed(10, T0, T0.AddSeconds(-30)));

    [Fact]
    public void Pause_resume_sequence_excludes_paused_time()
    {
        // run 0..100s, pause 100..400s, resume 400..450s
        var acc = TimerMath.Elapsed(0, T0, T0.AddSeconds(100));
        var total = TimerMath.Elapsed(acc, T0.AddSeconds(400), T0.AddSeconds(450));
        Assert.Equal(150, total);
    }

    [Theory]
    [InlineData(0, 60, null)]
    [InlineData(60, 0, "The end time must be after the start time.")]
    [InlineData(0, 0, "The end time must be after the start time.")]
    [InlineData(0, 24 * 3600 + 1, "A single entry cannot exceed 24 hours.")]
    public void Manual_range_validation(int startOffset, int endOffset, string? expected) =>
        Assert.Equal(expected, TimerMath.ValidateManualRange(T0.AddSeconds(startOffset), T0.AddSeconds(endOffset), T0.AddDays(2)));

    [Fact]
    public void Future_entries_are_rejected() =>
        Assert.Equal("Time entries cannot end in the future.", TimerMath.ValidateManualRange(T0, T0.AddHours(1), T0));

    [Fact]
    public void Overlap_is_half_open()
    {
        Assert.True(TimerMath.Overlaps(T0, T0.AddHours(2), T0.AddHours(1), T0.AddHours(3)));
        Assert.False(TimerMath.Overlaps(T0, T0.AddHours(1), T0.AddHours(1), T0.AddHours(2))); // touching is fine
    }

    [Fact]
    public void Unspecified_kind_is_treated_as_utc()
    {
        var unspecified = new DateTime(2026, 1, 1, 12, 0, 0, DateTimeKind.Unspecified);
        var utc = TimerMath.ToUtc(unspecified);
        Assert.Equal(DateTimeKind.Utc, utc.Kind);
        Assert.Equal(12, utc.Hour);
    }
}

public class DeliverableStateMachineTests
{
    [Theory]
    [InlineData(DeliverableStatus.Draft, true)]
    [InlineData(DeliverableStatus.InReview, true)]
    [InlineData(DeliverableStatus.ChangesRequested, true)]
    [InlineData(DeliverableStatus.Approved, true)]
    [InlineData(DeliverableStatus.Archived, false)]
    public void Publish_allowed_unless_archived(DeliverableStatus s, bool expected) => Assert.Equal(expected, DeliverableStateMachine.CanPublish(s));

    [Theory]
    [InlineData(DeliverableStatus.Draft, false)]
    [InlineData(DeliverableStatus.InReview, true)]
    [InlineData(DeliverableStatus.ChangesRequested, false)]
    [InlineData(DeliverableStatus.Approved, false)]
    [InlineData(DeliverableStatus.Archived, false)]
    public void Review_only_while_in_review(DeliverableStatus s, bool expected) => Assert.Equal(expected, DeliverableStateMachine.CanReview(s));

    [Fact]
    public void Review_outcomes()
    {
        Assert.Equal(DeliverableStatus.Approved, DeliverableStateMachine.AfterReview(ReviewDecision.Approved));
        Assert.Equal(DeliverableStatus.ChangesRequested, DeliverableStateMachine.AfterReview(ReviewDecision.ChangesRequested));
    }

    [Theory]
    [InlineData(ChangeRequestStatus.Open, ChangeRequestStatus.InProgress, true)]
    [InlineData(ChangeRequestStatus.Open, ChangeRequestStatus.Resolved, true)]
    [InlineData(ChangeRequestStatus.InProgress, ChangeRequestStatus.Rejected, true)]
    [InlineData(ChangeRequestStatus.Resolved, ChangeRequestStatus.Open, true)]
    [InlineData(ChangeRequestStatus.Resolved, ChangeRequestStatus.Rejected, false)]
    [InlineData(ChangeRequestStatus.Open, ChangeRequestStatus.Open, false)]
    [InlineData(ChangeRequestStatus.Rejected, ChangeRequestStatus.InProgress, false)]
    public void Change_request_transitions(ChangeRequestStatus from, ChangeRequestStatus to, bool expected) =>
        Assert.Equal(expected, DeliverableStateMachine.CanTransition(from, to));
}

public class DependencyGraphTests
{
    private static readonly Guid T1 = Guid.NewGuid(), T2 = Guid.NewGuid(), T3 = Guid.NewGuid(), T4 = Guid.NewGuid();

    [Fact]
    public void Self_dependency_is_a_cycle() => Assert.True(DependencyGraph.WouldCreateCycle([], T1, T1));

    [Fact]
    public void Direct_back_edge_is_a_cycle() => Assert.True(DependencyGraph.WouldCreateCycle([(T2, T1)], T1, T2));

    [Fact]
    public void Transitive_back_edge_is_a_cycle() =>
        // T3 -> T2 -> T1 ; adding T1 -> T3 closes the loop
        Assert.True(DependencyGraph.WouldCreateCycle([(T3, T2), (T2, T1)], T1, T3));

    [Fact]
    public void Diamond_is_not_a_cycle() =>
        Assert.False(DependencyGraph.WouldCreateCycle([(T4, T2), (T4, T3), (T2, T1)], T3, T1));
}
