using TaskFlow.Api.Common.Time;
using TaskFlow.Api.Domain;
using TaskFlow.Api.Modules.Calendar.Domain;
using TaskFlow.Api.Modules.Gantt.Domain;
using TaskFlow.Api.Modules.Reports;
using TaskFlow.Api.Modules.TimeTracking.Domain;

var passed = 0;

void Check(bool condition, string name)
{
    if (!condition)
    {
        throw new InvalidOperationException($"FAILED: {name}");
    }

    passed++;
    Console.WriteLine($"PASS: {name}");
}

void ExpectDomainViolation(Action action, string name)
{
    try
    {
        action();
    }
    catch (DomainRuleViolationException)
    {
        Check(true, name);
        return;
    }

    Check(false, name);
}

var userId = Guid.NewGuid();
var otherUserId = Guid.NewGuid();
var workspaceId = Guid.NewGuid();
var projectId = Guid.NewGuid();
var task1 = Guid.NewGuid();
var task2 = Guid.NewGuid();
var task3 = Guid.NewGuid();
var start = new DateTimeOffset(2026, 11, 23, 9, 0, 0, TimeSpan.Zero);
var timer = TimerStateMachine.Start(userId, workspaceId, projectId, task1, start);
var paused = TimerStateMachine.Pause(timer, userId, start.AddMinutes(2));
var resumed = TimerStateMachine.Resume(paused, userId, start.AddMinutes(10));
var stopped = TimerStateMachine.Stop(resumed, userId, start.AddMinutes(11));

Check(paused.AccumulatedSeconds == 120, "Pause records only the running segment");
Check(stopped.DurationSeconds == 180, "Resume excludes paused time");
Check(TimerStateMachine.Stop(stopped.Session, userId, start.AddHours(1)) == stopped, "Stop is idempotent");
ExpectDomainViolation(() => TimerStateMachine.Pause(timer, otherUserId, start.AddMinutes(1)), "Timer owner is enforced");
ExpectDomainViolation(() => TimerStateMachine.Resume(paused, userId, start.AddMinutes(1)), "Resume cannot precede pause");

var interval = new TimeEntryInterval(
    Guid.NewGuid(), userId, workspaceId, projectId, task1,
    start.AddHours(14.5), start.AddHours(15.5));
var overlappingEntry = interval with
{
    EntryId = Guid.NewGuid(),
    StartedAtUtc = start.AddHours(15),
    EndedAtUtc = start.AddHours(16)
};
var adjacentEntry = interval with
{
    EntryId = Guid.NewGuid(),
    StartedAtUtc = start.AddHours(15.5),
    EndedAtUtc = start.AddHours(16)
};

Check(TimeEntryRules.GetDurationSeconds(interval.StartedAtUtc, interval.EndedAtUtc) == 3600,
    "Cross-midnight elapsed time uses UTC instants");
Check(TimeEntryRules.HasOwnerOverlap(interval, [overlappingEntry]), "Overlapping owner intervals are detected");
Check(!TimeEntryRules.HasOwnerOverlap(interval, [adjacentEntry]), "Adjacent half-open intervals do not overlap");

var newYork = TimeZoneInfo.FindSystemTimeZoneById("America/New_York");
var springForward = WorkspaceDateRangeConverter.ToUtcBounds(
    new DateOnly(2026, 3, 8), new DateOnly(2026, 3, 8), newYork);
var fallBack = WorkspaceDateRangeConverter.ToUtcBounds(
    new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 1), newYork);

Check(springForward.StartInclusiveUtc.Offset == TimeSpan.Zero
    && (springForward.EndExclusiveUtc - springForward.StartInclusiveUtc).TotalHours == 23,
    "Workspace date range honors the spring DST transition");
Check((fallBack.EndExclusiveUtc - fallBack.StartInclusiveUtc).TotalHours == 25,
    "Workspace date range honors the fall DST transition");

var calendarEvent = new CalendarEventData(
    workspaceId, projectId, userId, "Design review", null,
    start, start.AddHours(1), false,
    CalendarEventCategory.Meeting, CalendarEventVisibility.Project);
Check(CalendarEventRules.Validate(calendarEvent).StartsAtUtc.Offset == TimeSpan.Zero,
    "Calendar event timestamps normalize to UTC");
ExpectDomainViolation(
    () => CalendarEventRules.Validate(calendarEvent with { EndsAtUtc = start }),
    "Calendar event requires a positive duration");

var tasks = new[]
{
    new GanttTaskSchedule(task1, projectId, "Planning", new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 2), 100),
    new GanttTaskSchedule(task2, projectId, "Build", new DateOnly(2026, 11, 3), new DateOnly(2026, 11, 8), 50),
    new GanttTaskSchedule(task3, projectId, "Review", null, new DateOnly(2026, 11, 12), 0)
};
var firstDependency = new TaskDependencyData(projectId, task1, task2, TaskDependencyType.FinishToStart);
var secondDependency = new TaskDependencyData(projectId, task2, task3, TaskDependencyType.StartToStart);

Check(TaskDependencyGraph.ValidateAddition(
    projectId, task3, task1, TaskDependencyType.FinishToStart, tasks, [firstDependency, secondDependency]).Code
      == DependencyValidationCode.Cycle,
    "Dependency that closes a cycle is rejected");
Check(TaskDependencyGraph.ValidateAddition(
    projectId, task1, task2, TaskDependencyType.FinishToStart, tasks, [firstDependency]).Code
      == DependencyValidationCode.Duplicate,
    "Duplicate dependency is rejected");
Check(TaskDependencyGraph.ValidateAddition(
    projectId, task1, task1, TaskDependencyType.FinishToStart, tasks, []).Code
      == DependencyValidationCode.SelfDependency,
    "Self dependency is rejected");
Check(TaskDependencyGraph.ValidateAddition(
    Guid.NewGuid(), task1, task2, TaskDependencyType.FinishToStart, tasks, []).Code
      == DependencyValidationCode.CrossProjectTask,
    "Cross-project task references are rejected");
Check(TaskDependencyGraph.ValidateAddition(
    projectId, task1, task3, TaskDependencyType.FinishToStart, tasks, [firstDependency]).IsValid,
    "A valid acyclic dependency is accepted");

var milestone = new MilestoneData(
    projectId, "Release", null, new DateOnly(2026, 12, 1),
    MilestoneStatus.Upcoming, MilestoneVisibility.Internal, [task1, task2]);
Check(MilestoneRules.Validate(milestone, new HashSet<Guid>([task1, task2])).Title == "Release",
    "Milestone accepts linked tasks from the same project");
ExpectDomainViolation(
    () => MilestoneRules.Validate(milestone with { LinkedTaskIds = [task3] }, new HashSet<Guid>([task1, task2])),
    "Milestone rejects foreign project task IDs");
Check(GanttScheduleRules.Validate(tasks[2]).StartDate is null,
    "Unscheduled Gantt task does not receive an invented start date");
ExpectDomainViolation(
    () => GanttScheduleRules.Validate(tasks[0] with { StartDate = new DateOnly(2026, 11, 3) }),
    "Gantt task start cannot follow due date");

ExpectDomainViolation(
    () => TimerPauseAccountingRules.EnsureNoDuplicateActiveTimer(
        [
            new TimerSessionSnapshot
            {
                SessionId = Guid.NewGuid(),
                UserId = userId,
                ProjectId = projectId,
                StartedAtUtc = start,
                Status = TimerSessionStatus.Running
            }
        ],
        userId),
    "Duplicate active timer for same user is rejected");

var pauseSession = new TimerSessionSnapshot
{
    SessionId = Guid.NewGuid(),
    UserId = userId,
    ProjectId = projectId,
    StartedAtUtc = start,
    Status = TimerSessionStatus.Running,
    Pauses = [new TimerPauseInterval(start.AddMinutes(10), start.AddMinutes(20))]
};
Check(TimerPauseAccountingRules.CalculateActiveDuration(pauseSession, start.AddHours(1)) == TimeSpan.FromMinutes(50),
    "Pause accounting excludes paused interval");

var reportService = new ReportAggregationService();
var accessContext = new ReportAccessContext
{
    RequesterUserId = userId,
    WorkspaceId = workspaceId,
    AccessibleProjectIds = new HashSet<Guid>([projectId]),
    WorkspaceMemberUserIds = new HashSet<Guid>([userId]),
    IsWorkspaceManagerOrAdmin = false
};
var reportRange = new ReportQueryRange
{
    FromUtc = start,
    ToUtc = start.AddDays(1),
    Page = 1,
    PageSize = 25
};
var foreignEntryBatch = new ReportInputBatch
{
    Tasks = [],
    TimeEntries =
    [
        new ReportTimeEntrySlice
        {
            EntryId = Guid.NewGuid(),
            UserId = otherUserId,
            ProjectId = projectId,
            StartedAtUtc = start.AddHours(1),
            EndedAtUtc = start.AddHours(2),
            IsBillable = true
        }
    ]
};
var overview = await reportService.GetOverviewAsync(accessContext, reportRange, foreignEntryBatch);
Check(overview.TotalTrackedHours == 0.0 && overview.CompletionRatePercent == 0.0,
    "Reports exclude foreign workspace users and handle zero denominators safely");

Console.WriteLine($"All {passed} domain checks passed.");