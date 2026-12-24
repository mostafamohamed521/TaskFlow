/*
 * calendarEvent {id, workspaceId, projectId, title, startAt, endAt, allDay, description, type}
 * startAt/endAt are local wall-clock times in the workspace timezone (Africa/Cairo).
 * Events created in the UI are saved locally for the demo account.
 */
import { WORKSPACE_ID } from './workspace-projects.js';
import { getSession } from './mock-auth-service.js';
import { store } from '../../core/storage.js';
import { isApiMode, call } from '../../api/client.js';

const seedEvents = [
    { id: 'evt-team-sync-1', projectId: 'prj-internal', title: 'Team Sync', startAt: '2026-11-09T10:00:00', endAt: '2026-11-09T10:30:00', allDay: false, description: 'Weekly team sync.', type: 'event' },
    { id: 'evt-client-call', projectId: 'prj-website', title: 'Client Call', startAt: '2026-11-12T14:00:00', endAt: '2026-11-12T15:00:00', allDay: false, description: 'Review feedback with the client.', type: 'event' },
    { id: 'evt-team-sync-2', projectId: 'prj-internal', title: 'Team Sync', startAt: '2026-11-13T10:00:00', endAt: '2026-11-13T10:30:00', allDay: false, description: 'Weekly team sync.', type: 'event' }
].map((event) => ({ workspaceId: WORKSPACE_ID, ...event }));


const key = 'scheduling:events:' + (getSession()?.email ?? 'demo');
const saved = store.get(key);
const events = Array.isArray(saved) ? saved : (isApiMode() ? [] : seedEvents);

/* API mode: events come from /calendar/events and are created there. The API stores UTC instants; this page works with
   local wall-clock strings, so values are converted at the boundary. A failed save shows a banner and reloads the list. */
const LIVE = isApiMode() ? await import('../api/live-time-data.js') : null;
const pad = (value) => String(value).padStart(2, '0');
const toLocal = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`; };
const toUtc = (local) => new Date(local).toISOString();
let liveChain = Promise.resolve();

function fromItem(item) {
    const allDay = Boolean(item.allDay);
    const startAt = allDay ? item.start.slice(0, 10) + 'T00:00:00' : toLocal(item.start);
    const lastDay = allDay ? new Date(Date.parse(item.end) - 86400000).toISOString().slice(0, 10) : toLocal(item.end).slice(0, 10);

    return {
        id: item.sourceId, workspaceId: item.workspaceId, projectId: item.projectId ?? null, title: item.title, startAt,
        endAt: allDay ? `${lastDay}T00:00:00` : toLocal(item.end), allDay, description: '', type: 'event'
    };
}

async function loadLiveEvents() {
    const snapshot = await LIVE.hydrate();

    if (!snapshot.workspaceId) {
        return [];
    }

    const from = new Date(Date.now() - 120 * 86400000).toISOString();
    const to = new Date(Date.now() + 400 * 86400000).toISOString();
    const items = await call((api) => api.calendar.items({ from, to, workspaceId: snapshot.workspaceId, includeTasks: false, includeProjects: false, includeEvents: true }));

    return items.filter((item) => item.source === 'Event').map(fromItem);
}

if (LIVE) {
    events.splice(0, events.length, ...(await loadLiveEvents().catch(() => [])));
}

export function listEvents() {
    return [...events];
}


export function createEvent(input) {
    const event = { id: `evt-${crypto.randomUUID()}`, workspaceId: WORKSPACE_ID, type: 'event', ...input };

    events.push(event);

    if (LIVE) {
        liveChain = liveChain.then(async () => {
            const created = await call((api) => api.calendar.createEvent({
                workspaceId: event.workspaceId, projectId: event.projectId || undefined, title: event.title, description: event.description || undefined, location: event.location || undefined,
                startAt: event.allDay ? `${event.startAt.slice(0, 10)}T00:00:00.000Z` : toUtc(event.startAt),
                endAt: event.allDay ? `${new Date(Date.parse(`${event.endAt.slice(0, 10)}T00:00:00Z`) + 86400000).toISOString()}` : toUtc(event.endAt), allDay: Boolean(event.allDay), visibility: 'Workspace'
            }));

            event.id = created.id;
            window.dispatchEvent(new CustomEvent('tf:calendar-change'));
        }).catch(async (error) => {
            LIVE.reportWriteError(error);
            events.splice(0, events.length, ...(await loadLiveEvents().catch(() => events.filter((item) => item !== event))));
            window.dispatchEvent(new CustomEvent('tf:calendar-change'));
        });

        return event;
    }

    store.set(key,events);

    return event;
}

function liveBody(event) {
    return {
        title: event.title, description: event.description || undefined, location: event.location || undefined,
        startAt: event.allDay ? `${event.startAt.slice(0, 10)}T00:00:00.000Z` : toUtc(event.startAt),
        endAt: event.allDay ? `${new Date(Date.parse(`${event.endAt.slice(0, 10)}T00:00:00Z`) + 86400000).toISOString()}` : toUtc(event.endAt),
        allDay: Boolean(event.allDay)
    };
}

/* Edit an existing event. API mode sends PATCH /calendar/events/{id} (the project of an event is fixed after creation). */
export function updateEvent(id, patch) {
    const event = events.find((item) => item.id === id);

    if (!event) return null;

    const { projectId, ...changes } = patch;

    Object.assign(event, changes, LIVE ? {} : { projectId: projectId ?? event.projectId });

    if (LIVE) {
        liveChain = liveChain.then(async () => {
            await call((api) => api.calendar.updateEvent(event.id, liveBody(event)));
            window.dispatchEvent(new CustomEvent('tf:calendar-change'));
        }).catch(async (error) => {
            LIVE.reportWriteError(error);
            events.splice(0, events.length, ...(await loadLiveEvents().catch(() => events)));
            window.dispatchEvent(new CustomEvent('tf:calendar-change'));
        });

        return event;
    }

    store.set(key, events);

    return event;
}

export function deleteEvent(id) {
    const index = events.findIndex((item) => item.id === id);

    if (index < 0) return false;

    const [removed] = events.splice(index, 1);

    if (LIVE) {
        liveChain = liveChain.then(async () => {
            await call((api) => api.calendar.deleteEvent(removed.id));
            window.dispatchEvent(new CustomEvent('tf:calendar-change'));
        }).catch(async (error) => {
            LIVE.reportWriteError(error);
            events.splice(0, events.length, ...(await loadLiveEvents().catch(() => [...events, removed])));
            window.dispatchEvent(new CustomEvent('tf:calendar-change'));
        });

        return true;
    }

    store.set(key, events);

    return true;
}
