import { toDateKey, addDays, listDateKeys } from '../dates/date-utils.js';

function matchesProject(record, projectId) {
    return projectId === 'all' || record.projectId === projectId;
}

function inRange(dateKey, range) {
    return dateKey >= range.start && dateKey <= range.end;
}

export function getPreviousRange(range) {
    const length = listDateKeys(range.start, range.end).length;

    return { start: addDays(range.start, -length), end: addDays(range.start, -1) };
}

export function selectCompleted(tasks, range, projectId) {
    return tasks.filter((task) => {
        return task.completedAt
            && matchesProject(task, projectId)
            && inRange(toDateKey(task.completedAt), range);
    });
}

export function selectPlanned(tasks, range, projectId) {
    return tasks.filter((task) => matchesProject(task, projectId) && inRange(task.dueDate, range));
}

export function selectEntries(entries, range, projectId) {
    return entries.filter((entry) => {
        return matchesProject(entry, projectId) && inRange(toDateKey(entry.startedAt), range);
    });
}

export function sumSeconds(entries) {
    return entries.reduce((total, entry) => total + entry.durationSeconds, 0);
}

export function percentChange(current, previous) {
    if (previous === 0) {
        return null;
    }

    return Math.round(((current - previous) / previous) * 100);
}

export function buildDailySeries(range, completed, planned, entries) {
    return listDateKeys(range.start, range.end).map((key) => ({
        key,
        completed: completed.filter((task) => toDateKey(task.completedAt) === key).length,
        planned: planned.filter((task) => task.dueDate === key).length,
        seconds: sumSeconds(entries.filter((entry) => toDateKey(entry.startedAt) === key))
    }));
}

export function summarize({ tasks, entries, range, projectId }) {
    const previousRange = getPreviousRange(range);
    const completed = selectCompleted(tasks, range, projectId);
    const planned = selectPlanned(tasks, range, projectId);
    const periodEntries = selectEntries(entries, range, projectId);
    const previousCompleted = selectCompleted(tasks, previousRange, projectId);
    const previousEntries = selectEntries(entries, previousRange, projectId);

    return {
        completed,
        planned,
        periodEntries,
        completedCount: completed.length,
        plannedCount: planned.length,
        completionRate: planned.length ? Math.round((completed.length / planned.length) * 100) : null,
        seconds: sumSeconds(periodEntries),
        taskChange: percentChange(completed.length, previousCompleted.length),
        hoursChange: percentChange(sumSeconds(periodEntries), sumSeconds(previousEntries)),
        missingEstimates: planned.filter((task) => task.estimateMinutes === null).length,
        series: buildDailySeries(range, completed, planned, periodEntries)
    };
}
