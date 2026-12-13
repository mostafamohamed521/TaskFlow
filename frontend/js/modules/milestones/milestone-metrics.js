import { compareISODates, formatDisplayDate } from '../dates/ahd-date-utils.js';

/*
 * A done task counts as 1, an in-progress task as 0.5 and a task that
 * has not started as 0. Progress is the average across linked tasks.
 */
const TASK_PROGRESS_WEIGHTS = {
    done: 1,
    in_progress: 0.5,
    todo: 0
};

export const FILTER_KEYS = ['all', 'upcoming', 'completed', 'overdue'];

const STATUS_TONES = {
    completed: 'dark',
    'in-progress': 'orange',
    upcoming: 'grey',
    overdue: 'red'
};

export const STATUS_LABELS = {
    completed: 'Completed',
    'in-progress': 'In Progress',
    upcoming: 'Upcoming',
    overdue: 'Overdue'
};


export function calculateProgressPercent(milestone, tasksById) {
    if (milestone.status === 'completed') {
        return 100;
    }

    if (milestone.linkedTaskIds.length === 0) {
        return 0;
    }

    const totalWeight = milestone.linkedTaskIds.reduce((total, taskId) => {
        const task = tasksById.get(taskId);
        const weight = task ? TASK_PROGRESS_WEIGHTS[task.status] : 0;

        return total + weight;
    }, 0);

    return Math.round((totalWeight / milestone.linkedTaskIds.length) * 100);
}


/* Overdue is derived: due date before today and not completed. */
export function getDisplayStatus(milestone, progressPercent, today) {
    if (milestone.status === 'completed') {
        return 'completed';
    }

    if (compareISODates(milestone.dueDate, today) < 0) {
        return 'overdue';
    }

    if (progressPercent > 0) {
        return 'in-progress';
    }

    return 'upcoming';
}


export function buildMilestoneRows(milestones, tasksById, today) {
    return milestones.map((milestone) => {
        const progressPercent = calculateProgressPercent(milestone, tasksById);

        const status = getDisplayStatus(milestone, progressPercent, today);

        return {
            milestone,
            progressPercent,
            status,
            tone: STATUS_TONES[status]
        };
    });
}


/* "Upcoming" covers open milestones that are not overdue yet. */
export function filterRows(rows, filterKey) {
    if (filterKey === 'completed') {
        return rows.filter((row) => row.status === 'completed');
    }

    if (filterKey === 'overdue') {
        return rows.filter((row) => row.status === 'overdue');
    }

    if (filterKey === 'upcoming') {
        return rows.filter((row) => {
            return row.status === 'upcoming' || row.status === 'in-progress';
        });
    }

    return rows;
}


export function summarizeRows(rows) {
    const total = rows.length;
    const completedCount = rows.filter((row) => row.status === 'completed').length;
    const overdueCount = rows.filter((row) => row.status === 'overdue').length;
    const progressSum = rows.reduce((sum, row) => sum + row.progressPercent, 0);
    const lastDueDate = rows.reduce((latest, row) => {
        return compareISODates(row.milestone.dueDate, latest) > 0
            ? row.milestone.dueDate
            : latest;
    }, '');

    return {
        total,
        completedCount,
        overdueCount,
        lastDueDate,
        overallPercent: total === 0 ? 0 : Math.round(progressSum / total)
    };
}


export function buildHealthMessage(summary) {
    if (summary.total === 0) {
        return {
            tone: 'empty',
            title: 'No milestones yet',
            text: 'Add a milestone to start tracking this project.'
        };
    }

    if (summary.completedCount === summary.total) {
        return {
            tone: 'complete',
            title: 'Complete',
            text: 'All milestones for this project are completed.'
        };
    }

    if (summary.overdueCount > 0) {
        const noun = summary.overdueCount === 1 ? 'milestone is' : 'milestones are';

        return {
            tone: 'attention',
            title: 'Needs attention',
            text: `${summary.overdueCount} ${noun} past the due date and not completed.`
        };
    }

    return {
        tone: 'on-track',
        title: 'On Track',
        text: `You're on track to complete this project by ${formatDisplayDate(summary.lastDueDate)}.`
    };
}
