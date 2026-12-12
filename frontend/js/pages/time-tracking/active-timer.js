/*
 * Active Timer page controller.
 *
 * Responsibilities: read DOM elements, render the current timer state,
 * and connect user actions to the shared timer service.
 * Timer rules live in modules/time-tracking/timer-service.js.
 */

import { format as formatDate, getDateKey, formatTime } from '../../modules/dates/ahd-date-utils.js';
import { formatClock as formatDuration } from '../../modules/time-tracking/duration-utils.js';

import {
    TASK_OPTIONS,
    formatTaskLabel,
    getTaskOptionById
} from '../../data/time-entries.js';

import {
    beginTimerReview,
    cancelTimerReview,
    getElapsedSeconds,
    getTimer,
    pauseTimer as pauseSharedTimer,
    resumeTimer as resumeSharedTimer,
    startTimer as startSharedTimer,
    stopTimer,
    updateTimerMeta
} from '../../modules/time-tracking/timer-service.js';
import { getTimeContext } from '../../modules/time-tracking/time-context.js';
import { saveTimerSession } from '../../services/mock/mock-time-entries-service.js';


const TICK_INTERVAL_MS = 250;
const TOAST_DURATION_MS = 5000;
const timeContext = getTimeContext() || {
    workspaceId: 'workspace-demo',
    memberId: 'member-ahd',
    role: 'admin'
};


function getTimerSnapshot() {
    const timer = getTimer(timeContext.memberId);

    if (timer.status === 'idle') {
        return null;
    }

    const durationSeconds = getElapsedSeconds(timer);

    return {
        ...timer,
        durationSeconds,
        review: timer.status === 'review'
            ? {
                taskId: timer.taskId,
                durationSeconds,
                note: timer.note,
                isBillable: timer.isBillable
            }
            : null
    };
}


function toActionResult(result) {
    return result.ok ? result : { ...result, error: result.reason || 'The timer action could not be completed.' };
}


function beginReview() {
    return toActionResult(beginTimerReview(timeContext.memberId));
}


function cancelReview() {
    return toActionResult(cancelTimerReview(timeContext.memberId));
}


function pauseTimer() {
    return toActionResult(pauseSharedTimer(timeContext.memberId));
}


function resumeTimer() {
    return toActionResult(resumeSharedTimer(timeContext.memberId));
}


function startTimer({ taskId, note, isBillable }) {
    const task = getTaskOptionById(taskId);

    if (!task) {
        return { ok: false, field: 'task', error: 'Choose a valid task before starting the timer.' };
    }

    return toActionResult(startSharedTimer({
        workspaceId: timeContext.workspaceId,
        projectId: task.projectId,
        taskId,
        memberId: timeContext.memberId,
        note,
        isBillable
    }));
}


function switchTimerTask(taskId) {
    const task = getTaskOptionById(taskId);

    if (!task) {
        return { ok: false, error: 'Choose a valid task.' };
    }

    return toActionResult(updateTimerMeta(timeContext.memberId, {
        projectId: task.projectId,
        taskId
    }));
}


function updateTimerDetails(changes) {
    return toActionResult(updateTimerMeta(timeContext.memberId, changes));
}


function commitReview({ note, isBillable }) {
    const stopped = stopTimer(timeContext.memberId);

    if (!stopped.ok) {
        return toActionResult(stopped);
    }

    const saved = saveTimerSession(stopped.session, { note, isBillable });

    if (!saved.ok) {
        return {
            ok: false,
            error: Object.values(saved.errors || {})[0] || 'The time entry could not be saved.'
        };
    }

    return { ok: true, entry: saved.entry };
}


function formatClockTime(value) {
    return value ? formatTime(value) : '--:--';
}


function formatShortDate(value) {
    return value ? formatDate(getDateKey(value), { month: 'short', day: 'numeric', year: 'numeric' }) : 'No session';
}

const STATUS_LABELS = {
    idle: 'Idle',
    running: 'Running',
    paused: 'Paused',
    review: 'In review'
};

const STATE_COPY = {
    idle: {
        heading: 'No timer running',
        message: 'Choose a task and press Start to begin tracking time.'
    },
    running: {
        heading: 'Your time is being tracked',
        message: 'You can pause, resume or stop the timer anytime.'
    },
    paused: {
        heading: 'Timer paused',
        message: 'Elapsed time is locked. Press Resume to start a new interval.'
    },
    review: {
        heading: 'Review before saving',
        message: 'Confirm the duration, note and billable setting to save this entry.'
    },
    'no-task': {
        heading: 'No assigned task',
        message: 'There are no tasks available to track time against. Open Tasks to get one assigned.'
    },
    'invalid-task': {
        heading: 'Invalid task context',
        message: 'The task for this session could not be found. Select a valid task to continue.'
    }
};

const ALL_ACTIONS = ['pause', 'resume', 'stop', 'save'];

const CONTROL_RULES = {
    idle: { visible: ['start'], enabled: ['start'] },
    'no-task': { visible: ['start'], enabled: [] },
    running: { visible: ALL_ACTIONS, enabled: ['pause', 'stop'] },
    paused: { visible: ALL_ACTIONS, enabled: ['resume', 'stop'] },
    review: { visible: ALL_ACTIONS, enabled: ['save'] },
    'invalid-task': { visible: ALL_ACTIONS, enabled: [] }
};


/* ---------- DOM access ---------- */

function getElements() {
    const byId = (id) => document.getElementById(id);

    return {
        panel: byId('timer-panel'),
        statusLabel: byId('timer-status-label'),
        taskName: byId('timer-task-name'),
        elapsed: byId('timer-elapsed'),
        actionButtons: Array.from(document.querySelectorAll('[data-tf-action]')),

        detailsForm: byId('timer-details-form'),
        noteInput: byId('timer-note'),
        noteError: byId('timer-note-error'),
        billableInput: byId('timer-billable'),
        taskSelect: byId('timer-task'),
        taskError: byId('timer-task-error'),

        infoStarted: byId('info-started'),
        infoDate: byId('info-date'),
        infoElapsed: byId('info-elapsed'),
        infoStatus: byId('info-status'),
        stateCard: byId('state-card'),
        stateHeading: byId('state-heading'),
        stateMessage: byId('state-message'),
        stateLink: byId('state-link'),

        reviewDialog: byId('timer-review-dialog'),
        reviewForm: byId('timer-review-form'),
        reviewTask: byId('review-task'),
        reviewDuration: byId('review-duration'),
        reviewNote: byId('review-note'),
        reviewBillable: byId('review-billable'),
        reviewError: byId('review-error'),
        reviewCancel: byId('review-cancel'),

        switchDialog: byId('timer-switch-dialog'),
        switchMessage: byId('switch-message'),
        switchConfirm: byId('switch-confirm'),
        switchCancel: byId('switch-cancel'),

        toast: byId('timer-toast'),
        searchForm: byId('tf-search-form'),
        notificationsButton: byId('tf-notifications-button')
    };
}


function getRequestedTaskId() {
    const params = new URLSearchParams(window.location.search);

    return params.get('task') || '';
}


/* ---------- View state ---------- */

function resolveViewState(timer, pageState) {
    if (timer) {
        return getTaskOptionById(timer.taskId) ? timer.status : 'invalid-task';
    }

    if (pageState.requestedTaskId && !getTaskOptionById(pageState.requestedTaskId)) {
        return 'invalid-task';
    }

    return TASK_OPTIONS.length === 0 ? 'no-task' : 'idle';
}


function getControlRule(viewState, timer) {
    if (viewState === 'invalid-task' && !timer) {
        return CONTROL_RULES.idle;
    }

    return CONTROL_RULES[viewState];
}


function getTaskDisplayName(elements, timer) {
    if (timer) {
        const task = getTaskOptionById(timer.taskId);

        return task ? formatTaskLabel(task) : 'Unknown task';
    }

    const selectedTask = getTaskOptionById(elements.taskSelect.value);

    return selectedTask ? formatTaskLabel(selectedTask) : 'No task selected';
}


/* ---------- Rendering ---------- */

function populateTaskOptions(elements) {
    const placeholder = new Option('Select a task', '');

    elements.taskSelect.add(placeholder);

    TASK_OPTIONS.forEach((task) => {
        elements.taskSelect.add(new Option(formatTaskLabel(task), task.taskId));
    });
}


function renderPanel(elements, timer) {
    const statusKey = timer ? timer.status : 'idle';

    elements.panel.dataset.state = statusKey;
    elements.statusLabel.textContent = STATUS_LABELS[statusKey];
    elements.elapsed.textContent = formatDuration(timer ? timer.durationSeconds : 0);
    elements.taskName.textContent = getTaskDisplayName(elements, timer);
}


function renderControls(elements, timer, viewState) {
    const rule = getControlRule(viewState, timer);

    elements.actionButtons.forEach((button) => {
        const action = button.dataset.tfAction;

        button.hidden = !rule.visible.includes(action);
        button.disabled = !rule.enabled.includes(action);
    });
}


function renderDetails(elements, timer, viewState) {
    const isReview = viewState === 'review';
    const hasNoTask = viewState === 'no-task';

    elements.taskSelect.disabled = isReview || hasNoTask;
    elements.noteInput.disabled = isReview || hasNoTask;
    elements.billableInput.disabled = isReview || hasNoTask;

    if (!timer) {
        return;
    }

    if (document.activeElement !== elements.noteInput) {
        elements.noteInput.value = timer.note;
    }

    elements.billableInput.checked = timer.isBillable;
    elements.taskSelect.value = getTaskOptionById(timer.taskId) ? timer.taskId : '';
}


function renderSessionInfo(elements, timer) {
    const statusKey = timer ? timer.status : 'idle';

    elements.infoStarted.textContent = timer ? formatClockTime(timer.startedAt) : '--:--';
    elements.infoDate.textContent = timer ? formatShortDate(timer.startedAt) : 'No session';
    elements.infoElapsed.textContent = formatDuration(timer ? timer.durationSeconds : 0);
    elements.infoStatus.textContent = STATUS_LABELS[statusKey];
    elements.infoStatus.dataset.state = statusKey;
}


function renderStateCard(elements, viewState) {
    const copy = STATE_COPY[viewState];

    elements.stateCard.dataset.state = viewState;
    elements.stateHeading.textContent = copy.heading;
    elements.stateMessage.textContent = copy.message;
    elements.stateLink.hidden = viewState !== 'no-task';
}


function render(elements, pageState) {
    const timer = getTimerSnapshot();
    const viewState = resolveViewState(timer, pageState);

    renderPanel(elements, timer);
    renderControls(elements, timer, viewState);
    renderDetails(elements, timer, viewState);
    renderSessionInfo(elements, timer);
    renderStateCard(elements, viewState);
}


/* ---------- Feedback helpers ---------- */

function showToast(elements, pageState, message) {
    window.clearTimeout(pageState.toastTimerId);

    elements.toast.textContent = message;
    elements.toast.classList.add('tf-time-toast--visible');

    pageState.toastTimerId = window.setTimeout(() => {
        elements.toast.classList.remove('tf-time-toast--visible');
    }, TOAST_DURATION_MS);
}


function clearFieldErrors(elements) {
    [
        [elements.taskSelect, elements.taskError],
        [elements.noteInput, elements.noteError]
    ].forEach(([input, errorElement]) => {
        input.removeAttribute('aria-invalid');
        errorElement.textContent = '';
        errorElement.hidden = true;
    });
}


function showFieldError(elements, pageState, field, message) {
    const targets = {
        task: [elements.taskSelect, elements.taskError],
        note: [elements.noteInput, elements.noteError]
    };
    const target = targets[field];

    if (!target) {
        showToast(elements, pageState, message);

        return;
    }

    const [input, errorElement] = target;

    input.setAttribute('aria-invalid', 'true');
    errorElement.textContent = message;
    errorElement.hidden = false;
    input.focus();
}


/* ---------- Review dialog ---------- */

function clearReviewError(elements) {
    elements.reviewError.textContent = '';
    elements.reviewError.hidden = true;
    elements.reviewNote.removeAttribute('aria-invalid');
}


function openReviewDialog(elements) {
    const timer = getTimerSnapshot();

    if (!timer || !timer.review) {
        return;
    }

    const task = getTaskOptionById(timer.review.taskId);

    elements.reviewTask.textContent = task ? formatTaskLabel(task) : 'Unknown task';
    elements.reviewDuration.textContent = formatDuration(timer.review.durationSeconds);
    elements.reviewNote.value = timer.review.note;
    elements.reviewBillable.checked = timer.review.isBillable;
    clearReviewError(elements);

    if (!elements.reviewDialog.open) {
        elements.reviewDialog.showModal();
    }
}


function showReviewError(elements, result) {
    elements.reviewError.textContent = result.error;
    elements.reviewError.hidden = false;

    if (result.field === 'note') {
        elements.reviewNote.setAttribute('aria-invalid', 'true');
        elements.reviewNote.focus();
    }
}


function handleReviewSubmit(event, elements, pageState) {
    event.preventDefault();

    const timer = getTimerSnapshot();
    const durationText = timer && timer.review ? formatDuration(timer.review.durationSeconds) : '00:00:00';
    const taskText = elements.reviewTask.textContent;

    const result = commitReview({
        note: elements.reviewNote.value.trim(),
        isBillable: elements.reviewBillable.checked
    });

    if (!result.ok) {
        showReviewError(elements, result);

        return;
    }

    elements.reviewDialog.close();
    elements.noteInput.value = '';
    elements.billableInput.checked = true;
    elements.taskSelect.value = '';

    showToast(elements, pageState, `Saved ${durationText} on ${taskText}. Demo entry stored in this browser only.`);
    render(elements, pageState);
}


function handleReviewClosed(elements, pageState) {
    const timer = getTimerSnapshot();

    if (timer && timer.status === 'review') {
        cancelReview();
        showToast(elements, pageState, 'Review cancelled. The timer is paused and nothing was saved.');
    }

    render(elements, pageState);
}


/* ---------- Task switching ---------- */

function openSwitchDialog(elements, pageState, nextTaskId) {
    const timer = getTimerSnapshot();
    const nextTask = getTaskOptionById(nextTaskId);

    pageState.pendingTaskId = nextTaskId;

    elements.switchMessage.textContent = `Switch to "${formatTaskLabel(nextTask)}"? `
        + `The ${formatDuration(timer.durationSeconds)} tracked so far will move to the new task.`;

    elements.switchDialog.showModal();
}


function handleTaskChange(elements, pageState) {
    const timer = getTimerSnapshot();
    const nextTaskId = elements.taskSelect.value;

    clearFieldErrors(elements);

    if (!timer) {
        if (nextTaskId) {
            pageState.requestedTaskId = '';
        }

        render(elements, pageState);

        return;
    }

    const currentTaskIsValid = Boolean(getTaskOptionById(timer.taskId));

    if (!nextTaskId) {
        render(elements, pageState);

        return;
    }

    if (!currentTaskIsValid) {
        switchTimerTask(nextTaskId);
        showToast(elements, pageState, 'Task updated for the current session.');
        render(elements, pageState);

        return;
    }

    elements.taskSelect.value = timer.taskId;
    openSwitchDialog(elements, pageState, nextTaskId);
}


function handleSwitchConfirm(elements, pageState) {
    const result = switchTimerTask(pageState.pendingTaskId);

    elements.switchDialog.close();
    pageState.pendingTaskId = null;

    if (!result.ok) {
        showToast(elements, pageState, result.error);
    } else {
        showToast(elements, pageState, 'Task switched. Tracked time moved to the new task.');
    }

    render(elements, pageState);
}


/* ---------- Timer actions ---------- */

function handleStart(elements, pageState) {
    clearFieldErrors(elements);

    const result = startTimer({
        taskId: elements.taskSelect.value,
        note: elements.noteInput.value.trim(),
        isBillable: elements.billableInput.checked
    });

    if (!result.ok) {
        showFieldError(elements, pageState, result.field, result.error);

        return;
    }

    pageState.requestedTaskId = '';
    showToast(elements, pageState, 'Timer started.');
    render(elements, pageState);
}


function handleSimpleTransition(elements, pageState, transition, successMessage) {
    const result = transition();

    if (!result.ok) {
        showToast(elements, pageState, result.error);
    } else {
        showToast(elements, pageState, successMessage);
    }

    render(elements, pageState);
}


function handleStop(elements, pageState) {
    const result = beginReview();

    if (!result.ok) {
        showToast(elements, pageState, result.error);
        render(elements, pageState);

        return;
    }

    render(elements, pageState);
    openReviewDialog(elements);
}


function handleAction(action, elements, pageState) {
    const actions = {
        start: () => handleStart(elements, pageState),
        pause: () => handleSimpleTransition(elements, pageState, pauseTimer, 'Timer paused. Elapsed time is locked.'),
        resume: () => handleSimpleTransition(elements, pageState, resumeTimer, 'Timer resumed in a new interval.'),
        stop: () => handleStop(elements, pageState),
        save: () => openReviewDialog(elements)
    };

    if (actions[action]) {
        actions[action]();
    }
}


/* ---------- Details form ---------- */

function handleNoteInput(elements, pageState) {
    const timer = getTimerSnapshot();

    clearFieldErrors(elements);

    if (!timer || timer.status === 'review') {
        return;
    }

    const result = updateTimerDetails({ note: elements.noteInput.value });

    if (!result.ok) {
        showFieldError(elements, pageState, result.field, result.error);
    }
}


function handleBillableChange(elements, pageState) {
    const timer = getTimerSnapshot();

    if (!timer || timer.status === 'review') {
        return;
    }

    updateTimerDetails({ isBillable: elements.billableInput.checked });

    const label = elements.billableInput.checked ? 'billable' : 'non-billable';

    showToast(elements, pageState, `Session marked as ${label}.`);
}


/* ---------- Setup ---------- */

function bindEvents(elements, pageState) {
    elements.actionButtons.forEach((button) => {
        button.addEventListener('click', () => {
            handleAction(button.dataset.tfAction, elements, pageState);
        });
    });

    elements.detailsForm.addEventListener('submit', (event) => event.preventDefault());
    elements.taskSelect.addEventListener('change', () => handleTaskChange(elements, pageState));
    elements.noteInput.addEventListener('input', () => handleNoteInput(elements, pageState));
    elements.billableInput.addEventListener('change', () => handleBillableChange(elements, pageState));

    elements.reviewForm.addEventListener('submit', (event) => handleReviewSubmit(event, elements, pageState));
    elements.reviewCancel.addEventListener('click', () => elements.reviewDialog.close());
    elements.reviewDialog.addEventListener('close', () => handleReviewClosed(elements, pageState));

    elements.switchConfirm.addEventListener('click', () => handleSwitchConfirm(elements, pageState));
    elements.switchCancel.addEventListener('click', () => elements.switchDialog.close());

    elements.searchForm.addEventListener('submit', (event) => {
        event.preventDefault();
        showToast(elements, pageState, 'Search is not connected in this demo.');
    });

    elements.notificationsButton.addEventListener('click', () => {
        showToast(elements, pageState, 'Notifications are not connected in this demo.');
    });

    document.addEventListener('visibilitychange', () => render(elements, pageState));
    window.addEventListener('pageshow', () => render(elements, pageState));
}


function applyRequestedTask(elements, pageState) {
    if (getTaskOptionById(pageState.requestedTaskId)) {
        elements.taskSelect.value = pageState.requestedTaskId;
    }
}


function announceRecovery(elements, pageState) {
    const timer = getTimerSnapshot();

    if (!timer) {
        return;
    }

    showToast(
        elements,
        pageState,
        'Session restored after refresh. Elapsed time is calculated from saved timestamps.'
    );

    if (timer.status === 'review') {
        openReviewDialog(elements);
    }
}


function init() {
    const elements = getElements();
    const pageState = {
        requestedTaskId: getRequestedTaskId(),
        pendingTaskId: null,
        toastTimerId: null
    };

    populateTaskOptions(elements);
    applyRequestedTask(elements, pageState);
    bindEvents(elements, pageState);
    render(elements, pageState);
    announceRecovery(elements, pageState);

    window.setInterval(() => render(elements, pageState), TICK_INTERVAL_MS);
}


init();
