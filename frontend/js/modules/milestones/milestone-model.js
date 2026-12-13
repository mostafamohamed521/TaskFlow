/* Pure milestone logic: progress, derived status, summary and validation. */
export const MILESTONES_DEMO_TODAY = '2026-11-15';

export const STATUS_LABELS = {
    completed: 'Completed',
    in_progress: 'In Progress',
    upcoming: 'Upcoming',
    overdue: 'Overdue'
};


export function getTaskProgress(task) {
    return task.progress ?? (task.status === 'done' ? 100 : 0);
}


export function calculateProgress(milestone, tasks) {
    if (milestone.status === 'completed') return 100;
    if (milestone.status === 'upcoming') return 0;
    if (Number.isFinite(milestone.progress)) return Math.max(0, Math.min(100, Math.round(milestone.progress)));

    const linked = tasks.filter((task) => milestone.linkedTaskIds.includes(task.id));

    if (!linked.length) return 0;

    const total = linked.reduce((sum, task) => sum + getTaskProgress(task), 0);

    return Math.round(total / linked.length);
}


export function getDisplayStatus(milestone, today = MILESTONES_DEMO_TODAY) {
    if (milestone.status === 'completed') return 'completed';
    if (milestone.dueDate < today) return 'overdue';

    return milestone.status;
}


export function matchesFilter(status, filter) {
    if (filter === 'all') return true;

    return status === filter;
}


export function summarize(rows) {
    const total = rows.length;
    const sum = rows.reduce((value, row) => value + row.progress, 0);
    const dates = rows.map((row) => row.milestone.dueDate).sort();

    return {
        total,
        percent: total ? Math.round(sum / total) : 0,
        completed: rows.filter((row) => row.status === 'completed').length,
        inProgress: rows.filter((row) => row.status === 'in_progress').length,
        overdue: rows.filter((row) => row.status === 'overdue').length,
        finishDate: dates.at(-1) ?? null
    };
}


export function validateMilestone(values, projectTasks) {
    const allowed = new Set(projectTasks.map((task) => task.id));
    const hasForeignTask = values.linkedTaskIds.some((id) => !allowed.has(id));

    return {
        title: values.title.trim().length >= 2 ? '' : 'Enter a milestone title (at least 2 characters).',
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(values.dueDate) ? '' : 'Choose a due date for this milestone.',
        tasks: hasForeignTask ? 'Only tasks from this project can be linked.' : ''
    };
}
