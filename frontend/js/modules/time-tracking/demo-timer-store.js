/*
 * DEMO active-timer store shared by the Active Timer page and the Time Tracking dashboard.
 * Holds at most one timer per demo user in sessionStorage (this browser tab only).
 * Replace with the real timer-service when it is integrated; nothing here is synced or sent anywhere.
 */

const STORAGE_KEY = 'taskflow-demo-active-timer';
const SEED_ELAPSED_MS = (1 * 3600 + 24 * 60 + 37) * 1000;


function createSeedTimer() {
    const now = Date.now();

    return {
        status: 'running',
        startedAt: now - SEED_ELAPSED_MS,
        segmentStartedAt: now - SEED_ELAPSED_MS,
        accumulatedMs: 0,
        projectId: 'p-web',
        taskId: 't-ui',
        billable: true,
        note: ''
    };
}


export function createIdleTimer() {
    return {
        status: 'idle',
        startedAt: null,
        segmentStartedAt: null,
        accumulatedMs: 0,
        projectId: '',
        taskId: '',
        billable: true,
        note: ''
    };
}


export function loadTimer() {
    try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY);

        if (raw) {
            return JSON.parse(raw);
        }
    } catch (error) {
        console.warn('Demo timer storage is unavailable.', error);
    }

    return saveTimer(createSeedTimer());
}


export function saveTimer(timer) {
    try {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(timer));
    } catch (error) {
        console.warn('Demo timer could not be stored.', error);
    }

    return timer;
}


export function getElapsedSeconds(timer, now = Date.now()) {
    const running = timer.status === 'running' ? now - timer.segmentStartedAt : 0;

    return Math.floor((timer.accumulatedMs + running) / 1000);
}


export function startTimer({ projectId, taskId, billable = true, note = '' }) {
    const now = Date.now();

    return saveTimer({
        status: 'running', startedAt: now, segmentStartedAt: now, accumulatedMs: 0,
        projectId, taskId, billable, note
    });
}


export function pauseTimer(timer) {
    if (timer.status !== 'running') {
        return timer;
    }

    return saveTimer({
        ...timer,
        status: 'paused',
        accumulatedMs: timer.accumulatedMs + (Date.now() - timer.segmentStartedAt),
        segmentStartedAt: null
    });
}


export function resumeTimer(timer) {
    if (timer.status === 'running' || timer.status === 'idle') {
        return timer;
    }

    return saveTimer({ ...timer, status: 'running', segmentStartedAt: Date.now() });
}


export function stopTimer(timer) {
    if (timer.status === 'idle' || timer.status === 'stopped') {
        return timer;
    }

    const paused = pauseTimer(timer);

    return saveTimer({ ...paused, status: 'stopped' });
}


export function updateTimer(timer, changes) {
    return saveTimer({ ...timer, ...changes });
}


export function clearTimer() {
    return saveTimer(createIdleTimer());
}