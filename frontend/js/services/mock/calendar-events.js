/*
 * calendarEvent {id, workspaceId, projectId, title, startAt, endAt, allDay, description, type}
 * startAt/endAt are local wall-clock times in the workspace timezone (Africa/Cairo).
 * Events created in the UI live in memory only and disappear on reload.
 */
import { workspace } from './workspace-projects.js';

const events = [
    { id: 'evt-team-sync-1', projectId: 'p-oncology', title: 'Team Sync', startAt: '2026-11-05T10:00:00', endAt: '2026-11-05T10:30:00', allDay: false, description: 'Weekly team sync.', type: 'event' },
    { id: 'evt-client-call', projectId: 'p-frontend', title: 'Client Call', startAt: '2026-11-10T14:00:00', endAt: '2026-11-10T15:00:00', allDay: false, description: 'Review feedback with the client.', type: 'event' },
    { id: 'evt-team-sync-2', projectId: 'p-oncology', title: 'Team Sync', startAt: '2026-11-27T10:00:00', endAt: '2026-11-27T10:30:00', allDay: false, description: 'Weekly team sync.', type: 'event' }
].map((event) => ({ workspaceId: workspace.id, ...event }));


export function listEvents() {
    return [...events];
}


export function createEvent(input) {
    const event = { id: `evt-${events.length + 1}-demo`, workspaceId: workspace.id, type: 'event', ...input };

    events.push(event);

    return event;
}
