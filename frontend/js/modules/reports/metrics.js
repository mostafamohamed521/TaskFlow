import { toDateKey, addDays, listDateKeys } from '../dates/date-utils.js';

export const CLASS_ORDER = ['completed', 'inProgress', 'dueSoon', 'notStarted'];
export const CLASS_LABELS = {
    completed: 'Completed',
    inProgress: 'In progress',
    dueSoon: 'Due soon',
    notStarted: 'Not started'
};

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

export function classifyTask(task, today) {
    if (task.completedAt || task.status === 'completed') {
        return 'completed';
    }

    if (task.status === 'in_progress') {
        return 'inProgress';
    }

    if (task.dueDate >= today && task.dueDate <= addDays(today, 2)) {
        return 'dueSoon';
    }

    return 'notStarted';
}

export function buildMemberRows(scenarioData, filters, today) {
    const range = filters.range;

    return scenarioData.members
        .filter((member) => filters.memberId === 'all' || member.id === filters.memberId)
        .map((member) => {
            const memberTasks = scenarioData.tasks.filter((task) => {
                return task.assigneeIds.includes(member.id)
                    && (filters.projectId === 'all' || task.projectId === filters.projectId)
                    && inRange(task.dueDate, range);
            });
            const buckets = Object.fromEntries(CLASS_ORDER.map((key) => [key, { count: 0, minutes: 0 }]));

            memberTasks.forEach((task) => {
                const status = classifyTask(task, today);

                buckets[status].count += 1;
                buckets[status].minutes += task.estimatedMinutes || 0;
            });

            const loggedSeconds = scenarioData.entries
                .filter((entry) => entry.memberId === member.id)
                .filter((entry) => filters.projectId === 'all' || entry.projectId === filters.projectId)
                .filter((entry) => inRange(entry.date || toDateKey(entry.startedAt), range))
                .reduce((total, entry) => total + entry.durationSeconds, 0);

            return {
                member,
                tasks: memberTasks,
                assigned: memberTasks.length,
                completed: buckets.completed.count,
                dueSoon: buckets.dueSoon.count,
                loggedSeconds,
                buckets
            };
        });
}

export function summarizeRows(rows) {
    const estimatedMinutes = rows.reduce((total, row) => {
        return total + Object.values(row.buckets).reduce((sum, bucket) => sum + bucket.minutes, 0);
    }, 0);
    const assignedTasks = rows.reduce((total, row) => total + row.assigned, 0);

    return {
        memberCount: rows.length,
        assignedTasks,
        dueSoon: rows.reduce((total, row) => total + row.dueSoon, 0),
        loggedSeconds: rows.reduce((total, row) => total + row.loggedSeconds, 0),
        hasEstimates: rows.some((row) => row.tasks.some((task) => Number.isFinite(task.estimatedMinutes))),
        estimatedMinutes
    };
}

export function findOverloadedMembers(rows) {
    const average = rows.length
        ? rows.reduce((total, row) => total + row.assigned, 0) / rows.length
        : 0;

    return average ? rows.filter((row) => row.assigned > average * 1.5) : [];
}

export function getMaxBarTotal(rows, mode) {
    return rows.reduce((maximum, row) => {
        const total = Object.values(row.buckets).reduce((sum, bucket) => {
            return sum + (mode === 'hours' ? bucket.minutes : bucket.count);
        }, 0);

        return Math.max(maximum, total);
    }, 0);
}

export function buildBarSegments(row, mode, maxTotal) {
    const total = Object.values(row.buckets).reduce((sum, bucket) => {
        return sum + (mode === 'hours' ? bucket.minutes : bucket.count);
    }, 0);

    return CLASS_ORDER
        .map((key) => {
            const value = mode === 'hours' ? row.buckets[key].minutes : row.buckets[key].count;

            return {
                key,
                value,
                widthPercent: maxTotal ? (value / maxTotal) * 100 : 0
            };
        })
        .filter((segment) => segment.value > 0 && total > 0);
}

export function filterEntries(entries, filters) {
    return entries.filter((entry) => {
        const date = entry.date || toDateKey(entry.startedAt);
        const matchesType = filters.type === 'all'
            || (filters.type === 'billable' && entry.billable)
            || (filters.type === 'non-billable' && !entry.billable);

        return date >= filters.from
            && date <= filters.to
            && (filters.projectId === 'all' || entry.projectId === filters.projectId)
            && (filters.memberId === 'all' || entry.memberId === filters.memberId)
            && matchesType;
    });
}

export function summarizeTimeEntries(entries) {
    const billable = entries.filter((entry) => entry.billable).reduce((total, entry) => total + entry.durationSeconds, 0);
    const total = sumSeconds(entries);

    return { total, billable, nonBillable: total - billable };
}

export function formatHours(seconds) {
    return `${(seconds / 3600).toFixed(1)}h`;
}

export function percentOf(part, total) {
    return total ? Math.round((part / total) * 100) : 0;
}

export function previousRange(from, to) {
    const length = listDateKeys(from, to).length;
    const end = addDays(from, -1);

    return { from: addDays(from, -length), to: end };
}

export function groupByWeek(entries) {
    const groups = new Map();

    entries.forEach((entry) => {
        const date = entry.date || toDateKey(entry.startedAt);
        const dateObject = new Date(`${date}T00:00:00Z`);
        const mondayOffset = (dateObject.getUTCDay() + 6) % 7;

        dateObject.setUTCDate(dateObject.getUTCDate() - mondayOffset);
        const week = dateObject.toISOString().slice(0, 10);
        const group = groups.get(week) || { date: week, total: 0, billable: 0 };

        group.total += entry.durationSeconds;
        if (entry.billable) {
            group.billable += entry.durationSeconds;
        }
        groups.set(week, group);
    });

    return Array.from(groups.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function groupByProject(entries) {
    const groups = new Map();

    entries.forEach((entry) => {
        const group = groups.get(entry.projectId) || { projectId: entry.projectId, seconds: 0 };

        group.seconds += entry.durationSeconds;
        groups.set(entry.projectId, group);
    });

    return Array.from(groups.values()).sort((a, b) => b.seconds - a.seconds);
}

export function toCsv(rows) {
    return rows.map((row) => row.map((value) => {
        const text = String(value ?? '');

        return `"${text.replace(/"/g, '""')}"`;
    }).join(',')).join('\r\n');
}
