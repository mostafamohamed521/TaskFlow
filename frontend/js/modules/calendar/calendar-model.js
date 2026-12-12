/* Pure calendar logic: merges the three sources without copying task or milestone data into events. */
import { tasks } from '../../services/mock/tasks.js';
import { milestones } from '../../services/mock/milestones.js';
import { listEvents } from '../../services/mock/calendar-events.js';
import { formatTime, listDateKeys } from '../dates/date-utils.js';
import { WORKSPACE_ID, getProjectWorkspace } from '../../services/mock/workspace-projects.js';

export const TYPE_LABELS = { task: 'Task Due', milestone: 'Milestone', event: 'Event' };
const WORKSPACE_ID = projects[0]?.workspaceId;


function getProjectWorkspace(projectId) {
    return projects.find((project) => project.id === projectId)?.workspaceId ?? null;
}


export function buildItems() {
    const taskItems = tasks.filter((task) => task.dueDate).map((task) => ({ ...task, kind: 'task', date: task.dueDate, allDay: true }));
    const milestoneItems = milestones.map((item) => ({ ...item, kind: 'milestone', date: item.dueDate, allDay: true }));
    const eventItems = listEvents().flatMap(event => listDateKeys(event.startAt.slice(0, 10),event.endAt.slice(0, 10)).map(date=>({...event,kind:'event',date})));

    return [...taskItems, ...milestoneItems, ...eventItems]
        .filter((item) => (item.kind === 'event' && !item.projectId && item.workspaceId === WORKSPACE_ID) || getProjectWorkspace(item.projectId) === WORKSPACE_ID)
        .sort(compareItems);
}


export function compareItems(a, b) {
    const timeA = a.allDay ? '' : a.startAt;
    const timeB = b.allDay ? '' : b.startAt;

    return a.date.localeCompare(b.date) || timeA.localeCompare(timeB);
}


export function filterItems(items, { project, type }) {
    return items.filter((item) => {
        const matchesProject = project === 'all' || item.projectId === project;
        const matchesType = type === 'all' || item.kind === type;

        return matchesProject && matchesType;
    });
}


export function groupByDate(items) {
    return items.reduce((groups, item) => {
        (groups[item.date] ||= []).push(item);

        return groups;
    }, {});
}


export function isOpen(item) {
    return !['done', 'completed'].includes(item.status);
}


export function describeWhen(item) {
    return item.allDay ? 'All day' : `${formatTime(item.startAt)} - ${formatTime(item.endAt)}`;
}
