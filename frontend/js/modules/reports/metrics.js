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


export const CLASS_ORDER = ['completed', 'inProgress', 'dueSoon', 'notStarted'];

export const CLASS_LABELS = {
    completed: 'Completed',
    inProgress: 'In progress',
    dueSoon: 'Due soon',
    notStarted: 'Not started'
};


export function classifyTask(task, today) {
    if (task.status === 'done' || task.status === 'completed') {
        return 'completed';
    }

    if (task.dueDate && task.dueDate >= today && task.dueDate <= addDays(today, 7)) {
        return 'dueSoon';
    }

    if (task.status === 'in_progress' || task.status === 'in-progress') {
        return 'inProgress';
    }

    return 'notStarted';
}


function isWithinRange(dateKey, range) {
    return !dateKey || (dateKey >= range.start && dateKey <= range.end);
}


export function buildMemberRows(data, filters, today) {
    const range = filters.range;
    const visibleMembers = data.members.filter((member) => {
        return filters.memberId === 'all' || member.id === filters.memberId;
    });

    return visibleMembers.map((member) => {
        const memberTasks = data.tasks.filter((task) => {
            return task.assigneeIds.includes(member.id)
                && (filters.projectId === 'all' || task.projectId === filters.projectId)
                && isWithinRange(task.dueDate, range);
        });
        const buckets = Object.fromEntries(CLASS_ORDER.map((key) => [key, { count: 0, minutes: 0 }]));
        let estimatedMinutes = 0;
        let hasEstimates = false;

        memberTasks.forEach((task) => {
            const key = classifyTask(task, today);
            const estimate = task.estimatedMinutes;

            buckets[key].count += 1;
            if (Number.isFinite(estimate)) {
                buckets[key].minutes += estimate;
                estimatedMinutes += estimate;
                hasEstimates = true;
            }
        });

        const memberEntries = data.entries.filter((entry) => {
            return entry.memberId === member.id
                && (filters.projectId === 'all' || entry.projectId === filters.projectId)
                && isWithinRange(toDateKey(entry.startedAt), range);
        });

        return {
            member,
            tasks: memberTasks,
            buckets,
            assigned: memberTasks.length,
            completed: buckets.completed.count,
            dueSoon: buckets.dueSoon.count,
            estimatedMinutes,
            hasEstimates,
            loggedSeconds: sumSeconds(memberEntries)
        };
    });
}


export function summarizeRows(rows) {
    return rows.reduce((summary, row) => {
        summary.assignedTasks += row.assigned;
        summary.dueSoon += row.dueSoon;
        summary.estimatedMinutes += row.estimatedMinutes;
        summary.loggedSeconds += row.loggedSeconds;
        summary.hasEstimates = summary.hasEstimates || row.hasEstimates;

        return summary;
    }, {
        memberCount: rows.length,
        assignedTasks: 0,
        dueSoon: 0,
        estimatedMinutes: 0,
        loggedSeconds: 0,
        hasEstimates: false
    });
}


export function findOverloadedMembers(rows) {
    const average = rows.length
        ? rows.reduce((total, row) => total + row.assigned, 0) / rows.length
        : 0;

    return average === 0 ? [] : rows.filter((row) => row.assigned > average * 1.5);
}


export function getMaxBarTotal(rows, mode) {
    return Math.max(0, ...rows.map((row) => mode === 'hours'
        ? row.estimatedMinutes
        : row.assigned));
}


export function buildBarSegments(row, mode, maxTotal) {
    return CLASS_ORDER.map((key) => {
        const value = mode === 'hours' ? row.buckets[key].minutes : row.buckets[key].count;

        return {
            key,
            value,
            widthPercent: maxTotal > 0 ? value / maxTotal * 100 : 0
        };
    });
}


export function filterEntries(entries, filters) {
    return entries.filter((entry) => {
        return entry.date >= filters.from
            && entry.date <= filters.to
            && (filters.projectId === 'all' || entry.projectId === filters.projectId)
            && (filters.memberId === 'all' || entry.memberId === filters.memberId)
            && (filters.type === 'all' || (filters.type === 'billable' ? entry.billable : !entry.billable));
    });
}


export function summarizeEntries(entries) {
    return entries.reduce((summary, entry) => {
        summary.total += entry.durationSeconds;

        if (entry.billable) {
            summary.billable += entry.durationSeconds;
        } else {
            summary.nonBillable += entry.durationSeconds;
        }

        return summary;
    }, { total: 0, billable: 0, nonBillable: 0 });
}


export function groupByWeek(entries) {
    const groups = new Map();

    entries.forEach((entry) => {
        const weekStart = addDays(entry.date, -((new Date(`${entry.date}T12:00:00Z`).getUTCDay() + 6) % 7));
        const group = groups.get(weekStart) ?? { date: weekStart, total: 0, billable: 0 };

        group.total += entry.durationSeconds;
        if (entry.billable) {
            group.billable += entry.durationSeconds;
        }

        groups.set(weekStart, group);
    });

    return [...groups.values()].sort((first, second) => first.date.localeCompare(second.date));
}


export function groupByProject(entries) {
    const groups = new Map();

    entries.forEach((entry) => {
        groups.set(entry.projectId, (groups.get(entry.projectId) ?? 0) + entry.durationSeconds);
    });

    return [...groups].map(([projectId, seconds]) => ({ projectId, seconds }));
}


export function formatHours(seconds) {
    const hours = seconds / 3600;

    return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}


export function percentOf(part, total) {
    return total ? Math.round((part / total) * 100) : 0;
}


export function previousRange(from, to) {
    const length = listDateKeys(from, to).length;

    return { from: addDays(from, -length), to: addDays(from, -1) };
}


export function toCsv(rows) {
    return rows.map((row) => row.map((value) => {
        const text = String(value ?? '');

        return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    }).join(',')).join('\r\n');
}
