/* ========================================
   TIMER SERVICE
   One timer per member, stored in localStorage so the
   Time Tracking page, the Active Timer page and the
   Task Details widget all read the same state.

   - Starts only when the person presses Start.
     Nothing runs automatically and nothing watches activity.
   - Elapsed time is calculated from timestamps, never
     counted with an interval, so it cannot drift or
     double count. Pages may redraw once per second,
     but only while they are open.
   - Stop returns a finished session. Saving it as a
     time entry is done by the time entries repository.
======================================== */

import { store } from "../../core/storage.js";
import { toWholeSeconds } from "./duration-utils.js";


export const TIMER_CHANGE_EVENT = "tf:timer-change";

const STATUSES = ["idle", "running", "paused"];


function storageKey(memberId) {
    return `timer:${memberId}`;
}


function createIdleTimer(memberId) {
    return {
        status: "idle",
        workspaceId: null,
        projectId: null,
        taskId: null,
        memberId,
        startedAt: null,
        accumulatedSeconds: 0,
        lastResumedAt: null
    };
}


function sanitize(saved, memberId) {
    const idle = createIdleTimer(memberId);

    if (!saved || typeof saved !== "object" || !STATUSES.includes(saved.status)) {
        return idle;
    }

    const timer = { ...idle, ...saved, memberId };

    timer.accumulatedSeconds = toWholeSeconds(timer.accumulatedSeconds);

    // A running timer without a resume time cannot be calculated: keep what was counted and pause it.
    if (timer.status === "running" && Number.isNaN(Date.parse(timer.lastResumedAt))) {
        timer.status = "paused";
        timer.lastResumedAt = null;
    }

    return timer;
}


function persist(timer) {
    if (timer.status === "idle") {
        store.remove(storageKey(timer.memberId));
    } else {
        store.set(storageKey(timer.memberId), timer);
    }

    window.dispatchEvent(new CustomEvent(TIMER_CHANGE_EVENT, { detail: { memberId: timer.memberId } }));

    return timer;
}


function secondsSince(isoTime, now) {
    return toWholeSeconds((now.getTime() - Date.parse(isoTime)) / 1000);
}


/* ----------------------------------------
   Read
---------------------------------------- */

export function getTimer(memberId) {
    return sanitize(store.get(storageKey(memberId)), memberId);
}


/** accumulatedSeconds + (now - lastResumedAt) while running, accumulatedSeconds otherwise. */
export function getElapsedSeconds(timer, now = new Date()) {
    if (timer.status === "running") {
        return timer.accumulatedSeconds + secondsSince(timer.lastResumedAt, now);
    }

    return timer.accumulatedSeconds;
}


/* ----------------------------------------
   Actions (each returns { ok, timer } or { ok: false, reason })
---------------------------------------- */

export function startTimer({
    workspaceId,
    projectId,
    taskId = null,
    memberId,
    note = "",
    isBillable = true,
    now = new Date()
}) {
    if (!memberId || !projectId) {
        return { ok: false, reason: "missing-target" };
    }

    const current = getTimer(memberId);

    if (current.status !== "idle") {
        return { ok: false, reason: "timer-already-active", timer: current };
    }

    const timer = persist({
        status: "running",
        workspaceId: workspaceId ?? null,
        projectId,
        taskId,
        memberId,
        startedAt: now.toISOString(),
        accumulatedSeconds: 0,
        lastResumedAt: now.toISOString(),
        note: String(note).trim(),
        isBillable: Boolean(isBillable)
    });

    return { ok: true, timer };
}

export function switchTimerTask(memberId, task) {
    const current = getTimer(memberId);

    if (current.status === "idle") {
        return { ok: false, reason: "timer-not-active", timer: current };
    }

    if (!task || !task.taskId || !task.projectId) {
        return { ok: false, reason: "invalid-task" };
    }

    const timer = persist({
        ...current,
        taskId: task.taskId,
        projectId: task.projectId
    });

    return { ok: true, timer };
}

export function updateTimerDetails(memberId, changes) {
    const current = getTimer(memberId);

    if (current.status === "idle") {
        return { ok: false, reason: "timer-not-active", timer: current };
    }

    const note = changes.note === undefined ? current.note : String(changes.note);

    if (note.length > 500) {
        return { ok: false, reason: "note-too-long", field: "note" };
    }

    const timer = persist({
        ...current,
        note,
        isBillable: changes.isBillable === undefined ? current.isBillable : Boolean(changes.isBillable)
    });

    return { ok: true, timer };
}

export function restorePausedTimer(session, { note = "", isBillable = true } = {}) {
    if (!session || !session.memberId || !session.projectId || !session.startedAt) {
        return { ok: false, reason: "invalid-session" };
    }

    const current = getTimer(session.memberId);

    if (current.status !== "idle") {
        return { ok: false, reason: "timer-already-active", timer: current };
    }

    const timer = persist({
        status: "paused",
        workspaceId: session.workspaceId ?? null,
        projectId: session.projectId,
        taskId: session.taskId ?? null,
        memberId: session.memberId,
        startedAt: session.startedAt,
        accumulatedSeconds: toWholeSeconds(session.durationSeconds),
        lastResumedAt: null,
        note: String(note),
        isBillable: Boolean(isBillable)
    });

    return { ok: true, timer };
}


export function pauseTimer(memberId, now = new Date()) {
    const current = getTimer(memberId);

    if (current.status !== "running") {
        return { ok: false, reason: "timer-not-running", timer: current };
    }

    const timer = persist({
        ...current,
        status: "paused",
        accumulatedSeconds: getElapsedSeconds(current, now),
        lastResumedAt: null
    });

    return { ok: true, timer };
}


export function resumeTimer(memberId, now = new Date()) {
    const current = getTimer(memberId);

    if (current.status !== "paused") {
        return { ok: false, reason: "timer-not-paused", timer: current };
    }

    const timer = persist({
        ...current,
        status: "running",
        lastResumedAt: now.toISOString()
    });

    return { ok: true, timer };
}


/**
 * Ends the timer and returns the finished session:
 * { workspaceId, projectId, taskId, memberId, startedAt, endedAt, durationSeconds }.
 * durationSeconds is what counts; endedAt - startedAt can be longer because of pauses.
 */
export function stopTimer(memberId, now = new Date()) {
    const current = getTimer(memberId);

    if (current.status === "idle") {
        return { ok: false, reason: "timer-not-active", timer: current };
    }

    const session = {
        workspaceId: current.workspaceId,
        projectId: current.projectId,
        taskId: current.taskId,
        memberId: current.memberId,
        startedAt: current.startedAt,
        endedAt: now.toISOString(),
        durationSeconds: getElapsedSeconds(current, now)
    };

    persist(createIdleTimer(memberId));

    return { ok: true, session };
}


/** Throws the timer away without creating a session. */
export function discardTimer(memberId) {
    persist(createIdleTimer(memberId));

    return { ok: true };
}


/* ----------------------------------------
   Subscribe (same tab and other tabs)
---------------------------------------- */

export function subscribeToTimer(memberId, callback) {
    const notify = () => callback(getTimer(memberId));

    const onLocalChange = (event) => {
        if (event.detail?.memberId === memberId) {
            notify();
        }
    };

    const onStorageChange = (event) => {
        if (event.key === null || String(event.key).endsWith(storageKey(memberId))) {
            notify();
        }
    };

    window.addEventListener(TIMER_CHANGE_EVENT, onLocalChange);
    window.addEventListener("storage", onStorageChange);

    return () => {
        window.removeEventListener(TIMER_CHANGE_EVENT, onLocalChange);
        window.removeEventListener("storage", onStorageChange);
    };
}