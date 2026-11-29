// Mock only. One canonical time-entry collection; reports derive hours from it.
import { currentUserId, members, projects, workspace } from './workspace-projects.js';
import { tasks } from './tasks.js';

export const WORKSPACE = workspace;
export const CURRENT_USER = {
    id: currentUserId,
    name: members.find((member) => member.id === currentUserId).name,
    role: 'manager'
};
export const CURRENT_MEMBER_ID = currentUserId;
export const MEMBERS = members;
export const PROJECTS = projects;
export const TASKS = tasks;

const HOURS = [
    { projectId: 'p-oncology', current: [8, 8, 8, 8, 8, 8, 4], previous: [7, 7, 7, 7, 7, 7, 6] },
    { projectId: 'p-frontend', current: [6, 6, 6, 6, 6, 6, 4], previous: [5, 5, 5, 5, 5, 5, 6] },
    { projectId: 'p-marketing', current: [4, 4, 4, 4, 4, 4, 4], previous: [4, 4, 4, 4, 4, 4, 3] }
];

function addDays(key, days) {
    const date = new Date(`${key}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}

function buildEntries(item, projectIndex) {
    const entries = [];
    const projectTasks = tasks.filter((task) => task.projectId === item.projectId);

    [[item.current, '2026-11-10'], [item.previous, '2026-11-03']].forEach(([hours, start]) => {
        hours.forEach((value, dayIndex) => {
            const task = projectTasks[dayIndex % projectTasks.length];
            const member = members[(dayIndex + projectIndex) % members.length];

            entries.push({
                id: `te-${item.projectId}-${start}-${dayIndex}`,
                projectId: item.projectId,
                taskId: task.id,
                memberId: member.id,
                source: 'manual',
                date: addDays(start, dayIndex),
                startedAt: `${addDays(start, dayIndex)}T09:00:00+02:00`,
                durationSeconds: value * 3600,
                billable: (dayIndex + projectIndex) % 3 !== 0
            });
        });
    });

    return entries;
}

export const timeEntries = HOURS.flatMap(buildEntries);

export function getTimeEntries() {
    return timeEntries;
}

export function listEntries() {
    return timeEntries;
}

export function findById(list, id) {
    return list.find((item) => item.id === id);
}
