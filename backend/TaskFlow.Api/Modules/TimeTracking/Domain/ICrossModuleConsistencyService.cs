namespace TaskFlow.Api.Modules.TimeTracking.Domain;

public interface ICrossModuleConsistencyService
{
    ArchivedTaskTimeEntryPolicy EvaluateArchivedTaskTimeEntry(
        ConsistencyCallerContext caller,
        TaskReferenceSnapshot task,
        Guid entryOwnerUserId,
        bool requestedNewEntry = false);

    TimerAfterProjectArchivePolicy EvaluateTimerAfterProjectArchive(
        ConsistencyCallerContext caller,
        ProjectLifecycleSnapshot project,
        Guid timerOwnerUserId,
        bool hasActiveOrPausedTimer);

    Task<IReadOnlyList<TimeSliceSegment>> SplitIntervalAcrossLocalDaysAsync(
        DateTimeOffset startUtc,
        DateTimeOffset endUtc,
        TimeZoneInfo workspaceTimeZone,
        CancellationToken cancellationToken = default);
}