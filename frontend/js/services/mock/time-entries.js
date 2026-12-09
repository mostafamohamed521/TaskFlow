// Mock only. One canonical time-entry collection; reports derive hours from it.
import { projects } from './workspace-projects.js';
import { tasks } from './tasks.js';

const WORKSPACE_ID = 'ws-1';
const workspace = { id: WORKSPACE_ID, name: 'My Workspace' };

export const members = [
    { id: 'member-ahd', name: 'Ahd Ammar', initials: 'AA', title: 'Frontend Developer', workspaceId: WORKSPACE_ID },
    { id: 'member-sarah', name: 'Sarah Sayed', initials: 'SS', title: 'Backend Developer', workspaceId: WORKSPACE_ID },
    { id: 'member-fatma', name: 'Fatma Abdelftah', initials: 'FA', title: 'UI/UX Designer', workspaceId: WORKSPACE_ID },
    { id: 'member-mostafa', name: 'Mostafa Ahmed', initials: 'MA', title: 'Full Stack Developer', workspaceId: WORKSPACE_ID },
    { id: 'member-ahmed', name: 'Ahmed Reda', initials: 'AR', title: 'DevOps Engineer', workspaceId: WORKSPACE_ID }
];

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
            const member = members[(projectIndex + dayIndex) % members.length];
            const task = projectTasks[dayIndex % projectTasks.length];
            const date = addDays(start, dayIndex);
            const isBillable = (projectIndex + dayIndex) % 3 !== 0;

            entries.push({
                id: `te-${item.projectId}-${start}-${dayIndex}`,
                workspaceId: WORKSPACE_ID,
                projectId: item.projectId,
                taskId: task?.id ?? null,
                memberId: member.id,
                date,
                billable: isBillable,
                isBillable,
                source: 'manual',
                startedAt: `${date}T09:00:00+02:00`,
                endedAt: `${date}T${String(9 + value).padStart(2, '0')}:00:00+02:00`,
                durationSeconds: value * 3600
            });
        });
    });

    return entries;
}

export const timeEntries = HOURS.flatMap(buildEntries);
export const WORKSPACE = { id: WORKSPACE_ID, name: workspace.name };
export const CURRENT_USER = {
    id: 'member-ahd',
    name: members[0].name,
    role: 'manager'
};
export const MEMBERS = members;
export const PROJECTS = projects;
export const TASKS = tasks;


export function getTimeEntries() {
    return [...timeEntries];
}


export function findById(collection, id) {
    return collection.find((item) => item.id === id) ?? null;
}
