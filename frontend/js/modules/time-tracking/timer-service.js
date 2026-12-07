/* ========================================
   TIMER SERVICE
   One timer per member, stored in localStorage so the
   Time Tracking page, the Active Timer page and the
   Task Details widget all read the same state.

   - Starts only when the person presses Start.
     Nothing runs automatically and nothing watches activity.
   - Elapsed time = accumulatedSeconds + running interval,
     calculated from timestamps with zero double counting on pause.
   - Stop/review returns a finished session for confirmation before
     saving via mock-time-entries-service.
======================================== */

import { store } from "../../core/storage.js";
import { toWholeSeconds } from "./duration-utils.js";


export const TIMER_CHANGE_EVENT = "tf:timer-change";

const STATUSES = ["idle", "running", "paused", "review"];


function storageKey(memberId) {
    return `timer:${memberId}`;
}


function createEntryDraftId() {
    const random = window.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    return `draft-${random}`;
}


function createIdleTimer(memberId) {
    return {
        entryId: null,
        status: "idle",
        workspaceId: null,
        projectId: null,
        taskId: null,
        memberId,
        startedAt: null,
        accumulatedSeconds: 0,
        lastResumedAt: null,
        note: "",
        isBillable: true
    };
}


function sanitize(saved, memberId) {
    const idle = createIdleTimer(memberId);

    if (!saved || typeof saved !== "object" || !STATUSES.includes(saved.status)) {
        return idle;
    }

    const timer = { ...idle, ...saved, memberId };

    timer.accumulatedSeconds = toWholeSeconds(timer.accumulatedSeconds);

    // A running timer without a valid resume timestamp cannot compute delta: lock accumulatedSeconds and pause.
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


/**
 * Elapsed integer seconds:
 * accumulatedSeconds + (now - lastResumedAt) while running,
 * accumulatedSeconds otherwise (zero double counting on pause/review).
 */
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

    const isoNow = now.toISOString();
    const timer = persist({
        entryId: createEntryDraftId(),
        status: "running",
        workspaceId: workspaceId ?? null,
        projectId,
        taskId,
        memberId,
        startedAt: isoNow,
        accumulatedSeconds: 0,
        lastResumedAt: isoNow,
        note: String(note || "").trim(),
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

    if (current.status !== "paused" && current.status !== "review") {
        return { ok: false, reason: "timer-not-paused", timer: current };
    }

    const timer = persist({
        ...current,
        status: "running",
        lastResumedAt: now.toISOString()
    });

    return { ok: true, timer };
}


/** Locks elapsed seconds and transitions active timer into pending review before saving. */
export function beginTimerReview(memberId, now = new Date()) {
    const current = getTimer(memberId);

    if (current.status === "idle") {
        return { ok: false, reason: "timer-not-active", timer: current };
    }

    const lockedSeconds = current.status === "running"
        ? getElapsedSeconds(current, now)
        : current.accumulatedSeconds;

    const timer = persist({
        ...current,
        status: "review",
        accumulatedSeconds: lockedSeconds,
        lastResumedAt: null
    });

    return { ok: true, timer };
}


/** Cancels pending review and keeps the timer paused with accumulatedSeconds intact. */
export function cancelTimerReview(memberId) {
    const current = getTimer(memberId);

    if (current.status !== "review") {
        return { ok: false, reason: "timer-not-in-review", timer: current };
    }

    const timer = persist({
        ...current,
        status: "paused",
        lastResumedAt: null
    });

    return { ok: true, timer };
}


/** Updates project, task, note, or billable metadata on an active timer without altering elapsed seconds. */
export function updateTimerMeta(memberId, changes = {}) {
    const current = getTimer(memberId);

    if (current.status === "idle") {
        return { ok: false, reason: "timer-not-active", timer: current };
    }

    const timer = persist({
        ...current,
        projectId: changes.projectId ?? current.projectId,
        taskId: changes.taskId !== undefined ? changes.taskId : current.taskId,
        note: changes.note !== undefined ? String(changes.note).trim() : current.note,
        isBillable: changes.isBillable !== undefined ? Boolean(changes.isBillable) : current.isBillable
    });

    return { ok: true, timer };
}


/**
 * Ends the timer and returns the finished session:
 * { entryId, workspaceId, projectId, taskId, memberId, startedAt, endedAt, durationSeconds, note, isBillable }.
 * durationSeconds comes strictly from integer accumulatedSeconds + running interval.
 */
export function stopTimer(memberId, now = new Date()) {
    const current = getTimer(memberId);

    if (current.status === "idle") {
        return { ok: false, reason: "timer-not-active", timer: current };
    }

    const session = {
        entryId: current.entryId,
        workspaceId: current.workspaceId,
        projectId: current.projectId,
        taskId: current.taskId,
        memberId: current.memberId,
        startedAt: current.startedAt,
        endedAt: now.toISOString(),
        durationSeconds: getElapsedSeconds(current, now),
        note: current.note || "",
        isBillable: Boolean(current.isBillable)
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
