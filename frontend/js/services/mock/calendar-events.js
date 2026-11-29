/*
 * calendarEvent {id, workspaceId, projectId, title, startAt, endAt, allDay, description, type}
 * startAt/endAt are local wall-clock times in the workspace timezone (Africa/Cairo).
 * Events created in the UI live in memory only and disappear on reload.
 */
import { WORKSPACE_ID } from './workspace-projects.js';

const events = [
    { id: 'evt-team-sync-1', projectId: 'prj-internal', title: 'Team Sync', startAt: '2025-11-05T10:00:00', endAt: '2025-11-05T10:30:00', allDay: false, description: 'Weekly team sync.', type: 'event' },
    { id: 'evt-client-call', projectId: 'prj-website', title: 'Client Call', startAt: '2025-11-10T14:00:00', endAt: '2025-11-10T15:00:00', allDay: false, description: 'Review feedback with the client.', type: 'event' },
    { id: 'evt-team-sync-2', projectId: 'prj-internal', title: 'Team Sync', startAt: '2025-11-27T10:00:00', endAt: '2025-11-27T10:30:00', allDay: false, description: 'Weekly team sync.', type: 'event' }
].map((event) => ({ workspaceId: WORKSPACE_ID, ...event }));


export function listEvents() {
    return [...events];
}


export function createEvent(input) {
    const event = { id: `evt-${events.length + 1}-demo`, workspaceId: WORKSPACE_ID, type: 'event', ...input };

    events.push(event);

    return event;
}
