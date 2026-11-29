import { store } from '../../core/storage.js';
import {
    getElapsedSeconds,
    getTimer,
    pauseTimer as pauseSharedTimer,
    resumeTimer as resumeSharedTimer,
    restorePausedTimer,
    startTimer as startSharedTimer,
    stopTimer as stopSharedTimer,
    switchTimerTask as switchSharedTimerTask,
    updateTimerDetails as updateSharedTimerDetails
} from '../../modules/time-tracking/timer-service.js';
import {
    DEMO_CURRENT_USER,
    getTaskOptionById,
    saveTimeEntry
} from '../../data/time-entries.js';
import { WORKSPACE_ID } from '../../services/mock/workspace-projects.js';

const REVIEW_KEY = `taskflow.activeTimer.review:${DEMO_CURRENT_USER.id}`;


function getReview() {
    return store.get(REVIEW_KEY);
}


function removeReview() {
    store.remove(REVIEW_KEY);
}


function toSnapshot(timer) {
    if (!timer || timer.status === 'idle') {
        return null;
    }

    const durationSeconds = getElapsedSeconds(timer);
    const snapshot = {
        ...timer,
        durationSeconds,
        note: timer.note || '',
        isBillable: timer.isBillable !== false,
        review: null
    };

    if (timer.status === 'review') {
        snapshot.review = {
            taskId: timer.taskId,
            durationSeconds,
            note: snapshot.note,
            isBillable: snapshot.isBillable
        };
    }

    return snapshot;
}


function actionResult(result) {
    if (result.ok) {
        return { ok: true, timer: result.timer };
    }

    const errors = {
        'timer-already-active': 'A timer is already active.',
        'timer-not-running': 'The timer is not running.',
        'timer-not-paused': 'The timer is not paused.',
        'timer-not-active': 'There is no active timer.',
        'note-too-long': 'Keep the note under 500 characters.',
        'invalid-task': 'Select a valid task.'
    };

    return {
        ok: false,
        field: result.field,
        error: errors[result.reason] || 'The timer action could not be completed.'
    };
}


export function getTimerSnapshot() {
    const review = getReview();

    if (review) {
        return {
            ...review,
            status: 'review',
            review: {
                taskId: review.taskId,
                durationSeconds: review.durationSeconds,
                note: review.note,
                isBillable: review.isBillable
            }
        };
    }

    return toSnapshot(getTimer(DEMO_CURRENT_USER.id));
}


export function startTimer({ taskId, note, isBillable }) {
    const task = getTaskOptionById(taskId);

    if (!task) {
        return { ok: false, field: 'task', error: 'Select a valid task.' };
    }

    const result = startSharedTimer({
        workspaceId: WORKSPACE_ID,
        projectId: task.projectId,
        taskId: task.taskId,
        memberId: DEMO_CURRENT_USER.id,
        note,
        isBillable
    });

    return actionResult(result);
}


export function pauseTimer() {
    return actionResult(pauseSharedTimer(DEMO_CURRENT_USER.id));
}


export function resumeTimer() {
    return actionResult(resumeSharedTimer(DEMO_CURRENT_USER.id));
}


export function switchTimerTask(taskId) {
    const task = getTaskOptionById(taskId);

    if (!task) {
        return { ok: false, error: 'Select a valid task.' };
    }

    return actionResult(switchSharedTimerTask(DEMO_CURRENT_USER.id, task));
}


export function updateTimerDetails(changes) {
    return actionResult(updateSharedTimerDetails(DEMO_CURRENT_USER.id, changes));
}


export function beginReview() {
    const current = toSnapshot(getTimer(DEMO_CURRENT_USER.id));
    const result = stopSharedTimer(DEMO_CURRENT_USER.id);

    if (!result.ok) {
        return actionResult(result);
    }

    const taskId = result.session.taskId;

    store.set(REVIEW_KEY, {
        ...result.session,
        taskId,
        note: current ? current.note : '',
        isBillable: current ? current.isBillable : true
    });

    return { ok: true };
}


export function cancelReview() {
    const review = getReview();

    if (!review) {
        return { ok: false, error: 'There is no session to resume.' };
    }

    const result = restorePausedTimer(review, {
        note: review.note,
        isBillable: review.isBillable
    });

    if (result.ok) {
        removeReview();
    }

    return actionResult(result);
}


export function commitReview({ note, isBillable }) {
    const review = getReview();

    if (!review) {
        return { ok: false, error: 'There is no session to save.' };
    }

    if (review.durationSeconds < 1) {
        return { ok: false, error: 'Nothing was recorded, so no entry was created.' };
    }

    if (String(note || '').length > 500) {
        return { ok: false, field: 'note', error: 'Keep the note under 500 characters.' };
    }

    saveTimeEntry({
        id: `entry-timer-${Date.now()}`,
        userId: review.memberId,
        taskId: review.taskId,
        projectId: review.projectId,
        startedAt: review.startedAt,
        endedAt: review.endedAt,
        durationSeconds: review.durationSeconds,
        note: String(note || '').trim(),
        isBillable: Boolean(isBillable),
        source: 'timer'
    });
    removeReview();

    return { ok: true };
}
