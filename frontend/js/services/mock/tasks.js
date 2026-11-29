// Mock only. Deterministic: the daily counts below are the single source for all totals.
// Current period 2026-11-10..16, previous period 2026-11-03..09 (workspace timezone +02:00).
// Tasks are paired by order: the n-th completion day goes with the n-th due day.
// Extra due days with no completion day are planned tasks that are still open.
import { members } from './workspace-projects.js';

const CURRENT_START = '2026-11-10';
const PREVIOUS_START = '2026-11-03';

const PLAN = [
    {
        projectId: 'p-oncology',
        completed: [2, 3, 3, 4, 3, 3, 2],
        due: [3, 3, 3, 4, 3, 2, 2],
        previous: [2, 2, 3, 3, 2, 2, 2]
    },
    {
        projectId: 'p-frontend',
        completed: [2, 2, 3, 3, 3, 2, 1],
        due: [2, 3, 3, 4, 4, 1, 1],
        previous: [2, 2, 3, 3, 2, 2, 1]
    },
    {
        projectId: 'p-marketing',
        completed: [1, 2, 2, 2, 2, 1, 2],
        due: [1, 2, 3, 2, 2, 2, 0],
        previous: [1, 2, 2, 2, 2, 2, 1]
    }
];

function addDays(key, days) {
    const date = new Date(`${key}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}

function expandDays(counts, start) {
    return counts.flatMap((count, dayIndex) => Array(count).fill(addDays(start, dayIndex)));
}

function buildTask(projectId, number, dueDate, completedDate) {
    const estimateMinutes = projectId === 'p-frontend' && number % 7 === 0 ? null : 60;

    return {
        id: `t-${projectId}-${number}`,
        projectId,
        title: `Task ${number}`,
        dueDate,
        completedAt: completedDate ? `${completedDate}T15:00:00+02:00` : null,
        estimateMinutes,
        estimatedMinutes: estimateMinutes,
        assigneeIds: [members[(number - 1) % members.length].id],
        status: completedDate ? 'completed' : number % 4 === 0 ? 'in_progress' : 'todo'
    };
}

function buildProjectTasks(plan) {
    const completedDays = expandDays(plan.completed, CURRENT_START);
    const dueDays = expandDays(plan.due, CURRENT_START);
    const previousDays = expandDays(plan.previous, PREVIOUS_START);
    const tasks = dueDays.map((due, i) => buildTask(plan.projectId, i + 1, due, completedDays[i] || null));

    previousDays.forEach((day, i) => {
        tasks.push(buildTask(plan.projectId, dueDays.length + i + 1, day, day));
    });

    return tasks;
}

export const tasks = PLAN.flatMap(buildProjectTasks);

export function getTasks() {
    return tasks;
}

export function listTasks(projectId) {
    return tasks.filter((task) => task.projectId === projectId);
}

export function getTask(taskId) {
    return tasks.find((task) => task.id === taskId);
}
