/*
 * Pure calculations for the Project Progress Report.
 *
 * Task buckets (exclusive):
 *   completed   = status "done"
 *   overdue     = not done AND dueDate before today
 *   in_progress = status "in_progress" and not overdue
 *   pending     = every other open task
 * Completion % = completed / total tasks in the current filter. Total 0 gives N/A (null), never 100%.
 * Milestones are project-level: counted for the selected projects, not filtered by period or status.
 * Milestone % = completed milestones / total milestones. It is never merged into task completion.
 */
import { DEMO_TODAY, addDays } from '../dates/date-utils.js';

export const REPORT_TODAY = DEMO_TODAY;
export const UPCOMING_DAYS = 30;

export const STATUS_KEYS = ['completed', 'in_progress', 'pending', 'overdue'];

export const STATUS_LABELS = {
    completed: 'Completed',
    in_progress: 'In Progress',
    pending: 'Pending',
    overdue: 'Overdue'
};

export const DATE_RANGES = [
    { id: 'nov-2025', label: 'Nov 1 \u2013 Nov 30, 2025', start: '2025-11-01', end: '2025-11-30' },
    { id: 'oct-2025', label: 'Oct 1 \u2013 Oct 31, 2025', start: '2025-10-01', end: '2025-10-31' },
    { id: 'dec-2025', label: 'Dec 1 \u2013 Dec 31, 2025', start: '2025-12-01', end: '2025-12-31' },
    { id: 'q4-2025', label: 'Oct 1 \u2013 Dec 31, 2025', start: '2025-10-01', end: '2025-12-31' }
];


export function getTaskBucket(task, today = REPORT_TODAY) {
    if (task.status === 'done') return 'completed';
    if (task.dueDate < today) return 'overdue';
    if (task.status === 'in_progress') return 'in_progress';

    return 'pending';
}


export function calculatePercent(part, total) {
    if (total === 0) return null;

    return Math.round((part / total) * 100);
}


export function countTasks(tasks, today = REPORT_TODAY) {
    const counts = { total: tasks.length, completed: 0, in_progress: 0, pending: 0, overdue: 0 };

    tasks.forEach((task) => {
        counts[getTaskBucket(task, today)] += 1;
    });

    return counts;
}


export function filterTasks(tasks, { status, range }, today = REPORT_TODAY) {
    return tasks.filter((task) => {
        const inRange = task.dueDate >= range.start && task.dueDate <= range.end;
        const matchesStatus = status === 'all' || getTaskBucket(task, today) === status;

        return inRange && matchesStatus;
    });
}


function sumCounts(list) {
    return list.reduce((sum, counts) => {
        Object.keys(sum).forEach((key) => {
            sum[key] += counts[key];
        });

        return sum;
    }, { total: 0, completed: 0, in_progress: 0, pending: 0, overdue: 0 });
}


function countMilestones(milestones) {
    const completed = milestones.filter((item) => item.status === 'completed').length;

    return { total: milestones.length, completed };
}


function findUpcoming(milestones, projects, today) {
    const limit = addDays(today, UPCOMING_DAYS);

    return milestones
        .filter((item) => item.status !== 'completed' && item.dueDate >= today && item.dueDate <= limit)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .map((item) => ({ ...item, projectName: projects.find((project) => project.id === item.projectId)?.name ?? '' }));
}


export function buildReport({ projects, tasks, milestones }, filters, today = REPORT_TODAY) {
    const range = DATE_RANGES.find((item) => item.id === filters.rangeId) ?? DATE_RANGES[0];
    const scoped = projects.filter((project) => filters.projectId === 'all' || project.id === filters.projectId);

    const allRows = scoped.map((project) => {
        const projectTasks = filterTasks(tasks.filter((task) => task.projectId === project.id), { status: filters.status, range }, today);
        const counts = countTasks(projectTasks, today);
        const projectMilestones = countMilestones(milestones.filter((item) => item.projectId === project.id));

        return { project, counts, percent: calculatePercent(counts.completed, counts.total), milestones: projectMilestones };
    });

    const rows = allRows.filter((row) => filters.projectId !== 'all' || row.counts.total > 0);
    const totals = sumCounts(rows.map((row) => row.counts));
    const scopedMilestones = milestones.filter((item) => scoped.some((project) => project.id === item.projectId));
    const milestoneCounts = countMilestones(scopedMilestones);

    return {
        range,
        rows,
        totals,
        completionPercent: calculatePercent(totals.completed, totals.total),
        distribution: STATUS_KEYS.map((key) => ({ key, count: totals[key], percent: calculatePercent(totals[key], totals.total) })),
        milestones: { ...milestoneCounts, percent: calculatePercent(milestoneCounts.completed, milestoneCounts.total), upcoming: findUpcoming(scopedMilestones, scoped, today) }
    };
}


function escapeCsv(value) {
    const text = String(value);

    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}


export function buildCsv(report) {
    const header = ['Project', 'Total Tasks', 'Completed', 'In Progress', 'Pending', 'Overdue', 'Completion %', 'Milestones Completed', 'Milestones Total'];
    const lines = report.rows.map((row) => [
        row.project.name,
        row.counts.total,
        row.counts.completed,
        row.counts.in_progress,
        row.counts.pending,
        row.counts.overdue,
        row.percent === null ? 'N/A' : row.percent,
        row.milestones.completed,
        row.milestones.total
    ]);

    return [header, ...lines].map((line) => line.map(escapeCsv).join(',')).join('\r\n');
}
