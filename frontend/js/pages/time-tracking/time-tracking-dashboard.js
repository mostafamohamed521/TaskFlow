/*
 * Time Tracking Dashboard controller (demo).
 * Every number is derived from the canonical entries in services/mock/time-entries.js.
 * The active timer here is a local demo; the shared timer service is a separate module.
 */

import { listEntries, projects, tasks, CURRENT_MEMBER_ID } from '../../services/mock/time-entries.js';
import { DEMO_TODAY, getWeekRange, addDays, formatShortDate } from '../../modules/dates/date-utils.js';
import { formatHoursAndMinutes, sumSeconds } from '../../modules/time-tracking/duration-utils.js';
import {
    loadTimer, getElapsedSeconds, startTimer, pauseTimer, resumeTimer, stopTimer
} from '../../modules/time-tracking/demo-timer-store.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PROJECT_COLORS = ['#123B31', '#2E7D32', '#4CAF7B', '#E9B996'];
const RECENT_LIMIT = 4;
const SECONDS_PER_HOUR = 3600;

const state = {
    preset: 'this-week',
    customRange: null,
    search: '',
    idle: { projectId: '', taskId: '' }
};

let tickHandle = null;
const el = (id) => document.getElementById(id);


/* ---------- Helpers ---------- */

function escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}


function findById(list, id) {
    return list.find((item) => item.id === id);
}


function myEntries() {
    return listEntries().filter((entry) => entry.memberId === CURRENT_MEMBER_ID);
}


function entriesBetween(range) {
    return myEntries().filter((entry) => entry.date >= range.from && entry.date <= range.to);
}


function getRange() {
    if (state.preset === 'last-week') {
        return getWeekRange(DEMO_TODAY, -1);
    }

    return state.preset === 'custom' && state.customRange ? state.customRange : getWeekRange(DEMO_TODAY, 0);
}


function listDays(range) {
    const days = [];

    for (let day = range.from; day <= range.to; day = addDays(day, 1)) {
        days.push(day);
    }

    return days;
}


function weekdayOf(dateString) {
    return WEEKDAYS[new Date(`${dateString}T12:00:00Z`).getUTCDay()];
}


function secondsOnDay(entries, day) {
    return sumSeconds(entries.filter((entry) => entry.date === day));
}


function formatClock(totalSeconds) {
    const pad = (value) => String(value).padStart(2, '0');

    return `${pad(Math.floor(totalSeconds / 3600))}:${pad(Math.floor((totalSeconds % 3600) / 60))}:${pad(totalSeconds % 60)}`;
}


function signedDuration(seconds) {
    return `${seconds >= 0 ? '+' : '-'}${formatHoursAndMinutes(Math.abs(seconds))}`;
}


function showToast(message) {
    const toast = document.createElement('p');

    toast.className = 'tf-time-toast';
    toast.textContent = message;
    el('tf-time-toasts').appendChild(toast);
    window.setTimeout(() => toast.remove(), 4500);
}


/* ---------- Active timer (demo, shared store) ---------- */

function renderTimer() {
    const timer = loadTimer();
    const container = el('tf-dash-timer');

    if (timer.status === 'idle') {
        renderIdleTimer(container);
    } else {
        const project = findById(projects, timer.projectId);
        const task = findById(tasks, timer.taskId);
        const icon = timer.status === 'running' ? 'i-pause' : 'i-play';
        const suffix = timer.status === 'running' ? '' : ` (${timer.status})`;

        container.innerHTML = `
            <div class="tf-dash-ring" data-status="${timer.status}"><svg class="tf-icon"><use href="#${icon}" /></svg></div>
            <span class="tf-dash-timer-divider" aria-hidden="true"></span>
            <div class="tf-dash-timer-info">
                <span>Active Timer${suffix}</span>
                <strong>${escapeHtml(project.title)} &ndash; ${escapeHtml(task.title)}</strong>
                <time class="tf-dash-time" id="tf-dash-clock">${formatClock(getElapsedSeconds(timer))}</time>
            </div>
            <div class="tf-dash-timer-actions">
                <button class="tf-time-btn tf-time-btn-primary" type="button" data-timer="pause"${timer.status === 'running' ? '' : ' disabled'}>
                    <svg class="tf-icon"><use href="#i-pause" /></svg>Pause
                </button>
                <button class="tf-time-btn tf-time-btn-outline" type="button" data-timer="resume"${timer.status === 'running' ? ' disabled' : ''}>
                    <svg class="tf-icon"><use href="#i-play" /></svg>Resume
                </button>
                <button class="tf-time-btn tf-time-btn-outline" type="button" data-timer="stop"${timer.status === 'stopped' ? ' disabled' : ''}>
                    <svg class="tf-icon"><use href="#i-stop" /></svg>Stop
                </button>
                <a class="tf-time-btn tf-time-btn-outline" href="active-timer.html">Open timer</a>
            </div>`;
    }

    renderTimerSide(timer);
}


function renderIdleTimer(container) {
    const available = tasks.filter((task) => task.projectId === state.idle.projectId);
    const projectOptions = projects.map((project) => {
        const selected = project.id === state.idle.projectId ? ' selected' : '';

        return `<option value="${project.id}"${selected}>${escapeHtml(project.title)}</option>`;
    }).join('');
    const taskOptions = available.map((task) => {
        const selected = task.id === state.idle.taskId ? ' selected' : '';

        return `<option value="${task.id}"${selected}>${escapeHtml(task.title)}</option>`;
    }).join('');

    container.innerHTML = `
        <div class="tf-dash-ring" data-status="idle"><svg class="tf-icon"><use href="#i-clock" /></svg></div>
        <span class="tf-dash-timer-divider" aria-hidden="true"></span>
        <div class="tf-dash-timer-info">
            <span>Active Timer</span>
            <strong>No timer running</strong>
            <span class="tf-dash-time" style="font-size:28px">00:00:00</span>
        </div>
        <div class="tf-dash-timer-form">
            <div>
                <label for="tf-dash-pick-project">Project</label>
                <select id="tf-dash-pick-project"><option value="">Select project</option>${projectOptions}</select>
            </div>
            <div>
                <label for="tf-dash-pick-task">Task</label>
                <select id="tf-dash-pick-task"><option value="">Select task</option>${taskOptions}</select>
            </div>
            <button class="tf-time-btn tf-time-btn-primary" type="button" data-timer="start"${state.idle.taskId ? '' : ' disabled'}>Start timer</button>
        </div>`;
}


function renderTimerSide(timer) {
    const active = timer.status !== 'idle';

    el('tf-dash-side-project').textContent = active ? findById(projects, timer.projectId).title : 'None';
    el('tf-dash-side-task').textContent = active ? findById(tasks, timer.taskId).title : 'None';
}


function tick() {
    const timer = loadTimer();
    const clock = el('tf-dash-clock');

    if (timer.status === 'running' && clock) {
        clock.textContent = formatClock(getElapsedSeconds(timer));
    }
}


function handleTimerClick(event) {
    const button = event.target.closest('[data-timer]');

    if (!button) {
        return;
    }

    const action = button.dataset.timer;
    const timer = loadTimer();

    if (action === 'pause') {
        pauseTimer(timer);
    } else if (action === 'resume') {
        resumeTimer(timer);
    } else if (action === 'stop') {
        stopTimer(timer);
        showToast('Timer stopped. Open the timer page to save it as an entry.');
    } else if (action === 'start') {
        const task = findById(tasks, state.idle.taskId);

        startTimer({ projectId: task.projectId, taskId: task.id });
    }

    renderTimer();
}


function handleTimerChange(event) {
    if (event.target.id === 'tf-dash-pick-project') {
        state.idle = { projectId: event.target.value, taskId: '' };
    } else if (event.target.id === 'tf-dash-pick-task') {
        state.idle.taskId = event.target.value;
    } else {
        return;
    }

    renderTimer();

    const focusId = event.target.id === 'tf-dash-pick-project' ? 'tf-dash-pick-project' : 'tf-dash-pick-task';

    el(focusId).focus();
}


/* ---------- Stats ---------- */

function sparkline(values) {
    const max = Math.max(...values, 1);
    const step = values.length > 1 ? 78 / (values.length - 1) : 0;
    const points = values.map((value, index) => `${(index * step).toFixed(1)},${(36 - (value / max) * 32).toFixed(1)}`);

    return `<svg class="tf-dash-spark" viewBox="0 0 78 40" aria-hidden="true"><polyline points="${points.join(' ')}" /></svg>`;
}


function percent(part, whole) {
    return whole === 0 ? 0 : Math.round((part / whole) * 100);
}


function previousRange() {
    if (state.preset === 'this-week') {
        return getWeekRange(DEMO_TODAY, -1);
    }

    return state.preset === 'last-week' ? getWeekRange(DEMO_TODAY, -2) : null;
}


function weekDelta(totalSeconds) {
    const previous = previousRange();

    if (!previous) {
        return 'No comparison for a custom range';
    }

    const before = sumSeconds(entriesBetween(previous));
    const label = state.preset === 'this-week' ? 'last week' : 'the week before';

    if (before === 0) {
        return `No entries ${label}`;
    }

    const change = Math.round(((totalSeconds - before) / before) * 100);

    return `${change >= 0 ? '+' : ''}${change}% vs ${label}`;
}


function renderStats() {
    const range = getRange();
    const inRange = entriesBetween(range);
    const total = sumSeconds(inRange);
    const billable = sumSeconds(inRange.filter((entry) => entry.billable));
    const nonBillable = total - billable;
    const all = myEntries();
    const todaySeconds = secondsOnDay(all, DEMO_TODAY);
    const yesterdaySeconds = secondsOnDay(all, addDays(DEMO_TODAY, -1));
    const lastSeven = listDays({ from: addDays(DEMO_TODAY, -6), to: DEMO_TODAY }).map((day) => secondsOnDay(all, day));
    const rangeDays = listDays(range).slice(-7).map((day) => secondsOnDay(inRange, day));
    const weekLabel = { 'this-week': 'This Week', 'last-week': 'Last Week', custom: 'Custom Range' }[state.preset];

    el('tf-dash-stats').innerHTML = `
        <article class="tf-dash-stat">
            <span class="tf-dash-stat-icon"><svg class="tf-icon"><use href="#i-clock" /></svg></span>
            <div class="tf-dash-stat-body">
                <span class="tf-dash-stat-label">Today</span>
                <span class="tf-dash-stat-value">${formatHoursAndMinutes(todaySeconds)}</span>
                <span class="tf-dash-stat-note">${signedDuration(todaySeconds - yesterdaySeconds)} vs yesterday</span>
            </div>
            ${sparkline(lastSeven)}
        </article>
        <article class="tf-dash-stat">
            <span class="tf-dash-stat-icon"><svg class="tf-icon"><use href="#i-calendar" /></svg></span>
            <div class="tf-dash-stat-body">
                <span class="tf-dash-stat-label">${weekLabel}</span>
                <span class="tf-dash-stat-value">${formatHoursAndMinutes(total)}</span>
                <span class="tf-dash-stat-note">${weekDelta(total)}</span>
            </div>
            ${sparkline(rangeDays)}
        </article>
        <article class="tf-dash-stat">
            <span class="tf-dash-stat-icon"><svg class="tf-icon"><use href="#i-coins" /></svg></span>
            <div class="tf-dash-stat-body">
                <span class="tf-dash-stat-label">Billable</span>
                <span class="tf-dash-stat-value">${formatHoursAndMinutes(billable)}</span>
                <span class="tf-dash-stat-note">${percent(billable, total)}% of total</span>
                <span class="tf-dash-meter"><span style="width:${percent(billable, total)}%"></span></span>
            </div>
        </article>
        <article class="tf-dash-stat">
            <span class="tf-dash-stat-icon tf-dash-stat-icon-warm"><svg class="tf-icon"><use href="#i-ban" /></svg></span>
            <div class="tf-dash-stat-body">
                <span class="tf-dash-stat-label">Non-billable</span>
                <span class="tf-dash-stat-value">${formatHoursAndMinutes(nonBillable)}</span>
                <span class="tf-dash-stat-note">${percent(nonBillable, total)}% of total</span>
                <span class="tf-dash-meter tf-dash-meter-warm"><span style="width:${percent(nonBillable, total)}%"></span></span>
            </div>
        </article>`;
}


/* ---------- Recent entries ---------- */

function renderRecent() {
    const query = state.search.trim().toLowerCase();
    const matches = myEntries()
        .filter((entry) => !query || `${entry.projectTitle} ${entry.taskTitle}`.toLowerCase().includes(query))
        .sort((a, b) => b.startAt.localeCompare(a.startAt));
    const rows = matches.slice(0, RECENT_LIMIT);

    el('tf-dash-recent-body').innerHTML = rows.map((entry) => {
        const color = PROJECT_COLORS[projects.findIndex((project) => project.id === entry.projectId) % PROJECT_COLORS.length];
        const pill = entry.billable
            ? '<span class="tf-time-pill tf-time-pill-yes">Yes</span>'
            : '<span class="tf-time-pill tf-time-pill-no">No</span>';

        return `
            <tr>
                <td><span class="tf-dash-dot" style="background:${color}"></span>${escapeHtml(entry.projectTitle)}</td>
                <td>${escapeHtml(entry.taskTitle)}</td>
                <td>${formatHoursAndMinutes(entry.durationSeconds)}</td>
                <td>${formatShortDate(entry.date)}</td>
                <td>${pill}</td>
                <td><a class="tf-dash-kebab" href="entries.html" aria-label="Manage ${escapeHtml(entry.taskTitle)} in Time Entries">&#8942;</a></td>
            </tr>`;
    }).join('');

    el('tf-dash-empty').hidden = matches.length > RECENT_LIMIT;
}


/* ---------- Hours by project ---------- */

function renderProjectBars() {
    const inRange = entriesBetween(getRange());
    const totals = projects
        .map((project) => ({
            title: project.title,
            seconds: sumSeconds(inRange.filter((entry) => entry.projectId === project.id))
        }))
        .filter((row) => row.seconds > 0)
        .sort((a, b) => b.seconds - a.seconds);

    const top = totals.slice(0, 3);
    const others = sumSeconds(totals.slice(3));
    const rows = others > 0 ? [...top, { title: 'Others', seconds: others }] : top;

    if (rows.length === 0) {
        el('tf-dash-bars').innerHTML = '<p class="tf-dash-note">No time recorded in this range.</p>';
        return;
    }

    const maxHours = Math.max(8, Math.ceil(Math.max(...rows.map((row) => row.seconds)) / SECONDS_PER_HOUR / 2) * 2);
    const ticks = [];

    for (let hour = 0; hour <= maxHours; hour += 2) {
        ticks.push(`<li>${hour}h</li>`);
    }

    const bars = rows.map((row, index) => {
        const width = (row.seconds / SECONDS_PER_HOUR / maxHours) * 100;

        return `
            <div class="tf-dash-bar-row">
                <span>${escapeHtml(row.title)}</span>
                <span class="tf-dash-bar-track"><span class="tf-dash-bar" style="width:${width}%;background:${PROJECT_COLORS[index]}"></span></span>
                <strong>${formatHoursAndMinutes(row.seconds)}</strong>
            </div>`;
    });

    el('tf-dash-bars').innerHTML = `${bars.join('')}
        <div class="tf-dash-axis"><span></span><ol aria-hidden="true">${ticks.join('')}</ol><span></span></div>`;
}


function renderBreakdown() {
    const range = getRange();
    const days = listDays(range);
    const inRange = entriesBetween(range);
    const title = { 'this-week': 'This Week Breakdown', 'last-week': 'Last Week Breakdown', custom: 'Daily Breakdown' }[state.preset];

    el('tf-dash-breakdown-title').textContent = title;

    if (days.length > 7) {
        el('tf-dash-days').innerHTML = '<li class="tf-dash-note" style="grid-column:1/-1;background:none">Daily breakdown is shown for ranges up to 7 days.</li>';
        return;
    }

    el('tf-dash-days').innerHTML = days.map((day) => {
        return `<li><strong>${weekdayOf(day)}</strong>${formatHoursAndMinutes(secondsOnDay(inRange, day))}</li>`;
    }).join('');
}


function renderAll() {
    renderStats();
    renderRecent();
    renderProjectBars();
    renderBreakdown();
}


/* ---------- Range controls ---------- */

function setPreset(preset) {
    state.preset = preset;

    document.querySelectorAll('[data-range]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.range === preset));
    });

    renderAll();
}


function applyCustomRange(event) {
    event.preventDefault();

    const from = el('tf-dash-from').value;
    const to = el('tf-dash-to').value;
    const error = el('tf-dash-custom-error');
    let message = '';

    if (!from || !to) {
        message = 'Choose both a start and an end date.';
    } else if (to < from) {
        message = 'The end date must be on or after the start date.';
    }

    error.textContent = message;
    error.hidden = !message;

    if (!message) {
        state.customRange = { from, to };
        setPreset('custom');
    }
}


function bindEvents() {
    el('tf-dash-timer').addEventListener('click', handleTimerClick);
    el('tf-dash-timer').addEventListener('change', handleTimerChange);

    document.querySelectorAll('[data-range]').forEach((button) => {
        button.addEventListener('click', () => {
            const isCustom = button.dataset.range === 'custom';
            const panel = el('tf-dash-custom');

            if (isCustom) {
                panel.hidden = !panel.hidden;
                button.setAttribute('aria-expanded', String(!panel.hidden));

                if (state.customRange) {
                    setPreset('custom');
                }
            } else {
                panel.hidden = true;
                el('tf-dash-custom-toggle').setAttribute('aria-expanded', 'false');
                setPreset(button.dataset.range);
            }
        });
    });

    el('tf-dash-custom').addEventListener('submit', applyCustomRange);

    el('tf-dash-search-form').addEventListener('submit', (event) => event.preventDefault());
    el('tf-dash-search-input').addEventListener('input', (event) => {
        state.search = event.target.value;
        renderRecent();
    });

    el('tf-dash-start-tracking').addEventListener('click', () => {
        if (loadTimer().status !== 'idle') {
            showToast('A timer is already active. Open the timer page to stop or save it.');
            return;
        }

        el('tf-dash-pick-project').focus();
    });

    el('tf-dash-bell').addEventListener('click', () => showToast('Notifications are not part of this demo.'));
}


function init() {
    bindEvents();
    renderTimer();
    renderAll();
    tickHandle = window.setInterval(tick, 1000);
}


init();