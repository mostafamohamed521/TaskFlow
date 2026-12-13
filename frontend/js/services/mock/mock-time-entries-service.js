/* ========================================
   MOCK TIME ENTRIES SERVICE (demo only)

   The single source of recorded time. Entries, Timesheets,
   the Dashboard and every report read from here, so their
   totals always agree. Stored per workspace in localStorage.

   Replace these bodies with API calls later; keep the
   signatures and return shapes.
======================================== */

import { store } from "../../core/storage.js";
import { secondsBetween, toWholeSeconds } from "../../modules/time-tracking/duration-utils.js";
import { isApiMode } from "../../api/client.js";

/* API mode: entries live on the server. The page reads and edits a local copy of this list; every change made through
   writeAll() is diffed against the last server state and sent to /time-entries (create, update, delete). A failed
   write shows a banner and reloads the list from the server. */
const LIVE = isApiMode() ? await import("../api/live-time-data.js") : null;
const live = LIVE ? { workspaceId: null, entries: [], inflight: Promise.resolve() } : null;

if (live) {
    const snapshot = await LIVE.hydrate().catch(() => null);

    live.workspaceId = snapshot?.workspaceId ?? null;
    live.entries = snapshot?.entries ?? [];
}

const iso = (value) => new Date(value).toISOString();

async function pushDiff(before, after) {
    const { call } = await import("../../api/client.js");
    const known = new Map(before.map((entry) => [entry.id, entry]));
    const next = new Map(after.map((entry) => [entry.id, entry]));

    for (const entry of before) {
        if (!next.has(entry.id) && !entry.id.startsWith("entry-")) {
            await call((api) => api.time.deleteEntry(entry.id));
        }
    }

    for (const entry of after) {
        const old = known.get(entry.id);

        if (!old) {
            const created = await call((api) => api.time.createEntry({
                projectId: entry.projectId, taskId: entry.taskId || undefined, startedAt: iso(entry.startedAt), endedAt: iso(entry.endedAt),
                description: entry.note || undefined, isBillable: Boolean(entry.isBillable)
            }));
            const fresh = LIVE.toEntry(created);
            const index = live.entries.findIndex((item) => item.id === entry.id);

            if (index !== -1) live.entries[index] = fresh;
        } else if (["projectId", "taskId", "startedAt", "endedAt", "note", "isBillable"].some((key) => String(old[key] ?? "") !== String(entry[key] ?? ""))) {
            const body = { startedAt: iso(entry.startedAt), endedAt: iso(entry.endedAt), description: entry.note, isBillable: Boolean(entry.isBillable) };

            if (entry.taskId) body.taskId = entry.taskId; else body.clearTask = true;

            const updated = await call((api) => api.time.updateEntry(entry.id, body));
            const index = live.entries.findIndex((item) => item.id === entry.id);

            if (index !== -1) live.entries[index] = LIVE.toEntry(updated);
        }
    }
}


export const TIME_ENTRIES_CHANGE_EVENT = "tf:time-entries-change";


function storageKey(workspaceId) {
    return `time-entries:${workspaceId}`;
}


function readAll(workspaceId) {
    if (live) {
        return live.entries.filter((entry) => entry.workspaceId === workspaceId || !entry.workspaceId).map((entry) => ({ ...entry }));
    }

    const saved = store.get(storageKey(workspaceId));

    return Array.isArray(saved) ? saved : [];
}


function writeAll(workspaceId, entries) {
    if (live) {
        const before = live.entries.map((entry) => ({ ...entry }));
        const stamped = entries.map((entry) => ({ ...entry, workspaceId: entry.workspaceId || workspaceId }));

        live.entries = stamped;
        window.dispatchEvent(new CustomEvent(TIME_ENTRIES_CHANGE_EVENT, { detail: { workspaceId } }));
        live.inflight = live.inflight.then(() => pushDiff(before, stamped)).then(
            () => window.dispatchEvent(new CustomEvent(TIME_ENTRIES_CHANGE_EVENT, { detail: { workspaceId } })),
            async (error) => {
                LIVE.reportWriteError(error);
                const fresh = await LIVE.hydrate(true).catch(() => null);

                live.entries = fresh?.entries ?? before;
                window.dispatchEvent(new CustomEvent(TIME_ENTRIES_CHANGE_EVENT, { detail: { workspaceId } }));
            }
        );

        return;
    }

    store.set(storageKey(workspaceId), entries);
    window.dispatchEvent(new CustomEvent(TIME_ENTRIES_CHANGE_EVENT, { detail: { workspaceId } }));
}


function createEntryId() {
    const random = window.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    return `entry-${random}`;
}


/**
 * Checks an entry before it is saved. Returns { ok, errors }
 * where errors maps a field name to a message for the form.
 */
export function validateEntry(entry) {
    const errors = {};

    if (!entry.workspaceId) {
        errors.workspaceId = "Choose a workspace.";
    }

    if (!entry.projectId) {
        errors.projectId = "Choose a project.";
    }

    if (!entry.memberId) {
        errors.memberId = "Choose a member.";
    }

    if (Number.isNaN(Date.parse(entry.startedAt))) {
        errors.startedAt = "Enter a valid start time.";
    }

    if (Number.isNaN(Date.parse(entry.endedAt))) {
        errors.endedAt = "Enter a valid end time.";
    } else if (!errors.startedAt && Date.parse(entry.endedAt) < Date.parse(entry.startedAt)) {
        errors.endedAt = "The end time must be after the start time.";
    }

    if (!Number.isInteger(entry.durationSeconds) || entry.durationSeconds < 1) {
        errors.durationSeconds = "Duration must be at least one second.";
    }

    if (String(entry.note || "").length > 500) {
        errors.note = "Keep the note under 500 characters.";
    }

    return { ok: Object.keys(errors).length === 0, errors };
}


/* ----------------------------------------
   Read
---------------------------------------- */

/** Newest first. Every filter is optional; from/to are ISO timestamps compared with startedAt. */
export function listTimeEntries({ workspaceId, memberId, projectId, taskId, from, to } = {}) {
    if (!workspaceId) {
        return [];
    }

    const fromTime = from ? Date.parse(from) : null;
    const toTime = to ? Date.parse(to) : null;

    return readAll(workspaceId)
        .filter((entry) => !memberId || entry.memberId === memberId)
        .filter((entry) => !projectId || entry.projectId === projectId)
        .filter((entry) => !taskId || entry.taskId === taskId)
        .filter((entry) => fromTime === null || Date.parse(entry.startedAt) >= fromTime)
        .filter((entry) => toTime === null || Date.parse(entry.startedAt) < toTime)
        .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}


export function getTimeEntry(workspaceId, entryId) {
    return readAll(workspaceId).find((entry) => entry.id === entryId) || null;
}


/* ----------------------------------------
   Write (each returns { ok, entry } or { ok: false, errors })
---------------------------------------- */

export function addTimeEntry(values) {
    const entry = {
        id: createEntryId(),
        source: values.source === "timer" ? "timer" : "manual",
        workspaceId: values.workspaceId,
        projectId: values.projectId,
        taskId: values.taskId || null,
        memberId: values.memberId,
        startedAt: values.startedAt,
        endedAt: values.endedAt,
        durationSeconds: toWholeSeconds(values.durationSeconds),
        isBillable: Boolean(values.isBillable),
        note: String(values.note || "").trim()
    };

    const result = validateEntry(entry);

    if (!result.ok) {
        return { ok: false, errors: result.errors };
    }

    writeAll(entry.workspaceId, [...readAll(entry.workspaceId), entry]);

    return { ok: true, entry };
}


export function updateTimeEntry(workspaceId, entryId, changes) {
    const entries = readAll(workspaceId);
    const index = entries.findIndex((entry) => entry.id === entryId);

    if (index === -1) {
        return { ok: false, errors: { id: "This entry no longer exists." } };
    }

    const updated = {
        ...entries[index],
        ...changes,
        id: entryId,
        workspaceId,
        durationSeconds: toWholeSeconds(changes.durationSeconds ?? entries[index].durationSeconds),
        isBillable: Boolean(changes.isBillable ?? entries[index].isBillable),
        note: String(changes.note ?? entries[index].note ?? "").trim()
    };

    const result = validateEntry(updated);

    if (!result.ok) {
        return { ok: false, errors: result.errors };
    }

    entries[index] = updated;
    writeAll(workspaceId, entries);

    return { ok: true, entry: updated };
}


export function deleteTimeEntry(workspaceId, entryId) {
    const entries = readAll(workspaceId);
    const remaining = entries.filter((entry) => entry.id !== entryId);

    if (remaining.length === entries.length) {
        return { ok: false };
    }

    writeAll(workspaceId, remaining);

    return { ok: true };
}


/**
 * Turns the session returned by stopTimer into a saved entry.
 * The duration is the timer's counted seconds (pauses excluded),
 * not endedAt - startedAt.
 */
export function saveTimerSession(session, { note = "", isBillable = false } = {}) {
    if (!session || session.durationSeconds < 1) {
        return { ok: false, errors: { durationSeconds: "Nothing was recorded, so no entry was created." } };
    }

    if (live) {
        /* The server creates the entry when the timer stops, with the exact counted seconds (pauses excluded). */
        const provisional = {
            id: `entry-pending-${Date.now()}`, source: "timer", workspaceId: session.workspaceId, projectId: session.projectId, taskId: session.taskId || null,
            memberId: session.memberId, startedAt: session.startedAt, endedAt: session.endedAt, durationSeconds: session.durationSeconds,
            isBillable: Boolean(isBillable), note: String(note || "").trim()
        };

        live.entries = [...live.entries, provisional];
        window.dispatchEvent(new CustomEvent(TIME_ENTRIES_CHANGE_EVENT, { detail: { workspaceId: session.workspaceId } }));
        live.inflight = live.inflight.then(async () => {
            const { call } = await import("../../api/client.js");
            let entry = LIVE.toEntry(await LIVE.stopServerTimer());
            const body = {};

            if (entry.note !== provisional.note) body.description = provisional.note;
            if (entry.isBillable !== provisional.isBillable) body.isBillable = provisional.isBillable;
            if (provisional.taskId && entry.taskId !== provisional.taskId) body.taskId = provisional.taskId;

            if (Object.keys(body).length) {
                entry = LIVE.toEntry(await call((api) => api.time.updateEntry(entry.id, body)));
            }

            live.entries = live.entries.map((item) => (item.id === provisional.id ? entry : item));
            window.dispatchEvent(new CustomEvent(TIME_ENTRIES_CHANGE_EVENT, { detail: { workspaceId: session.workspaceId } }));
        }).catch(async (error) => {
            LIVE.reportWriteError(error);
            const fresh = await LIVE.hydrate(true).catch(() => null);

            live.entries = fresh?.entries ?? live.entries.filter((item) => item.id !== provisional.id);
            window.dispatchEvent(new CustomEvent(TIME_ENTRIES_CHANGE_EVENT, { detail: { workspaceId: session.workspaceId } }));
        });

        return { ok: true, entry: provisional };
    }

    return addTimeEntry({
        ...session,
        source: "timer",
        durationSeconds: session.durationSeconds || secondsBetween(session.startedAt, session.endedAt),
        isBillable,
        note
    });
}