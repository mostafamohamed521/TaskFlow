/* ========================================
   TIME TRACKING DASHBOARD
   Every number is calculated from the saved time entries
   (mock-time-entries-service) so it matches Entries,
   Timesheets and the reports. The timer is the shared
   timer-service, the same one the Task Details widget uses.
======================================== */

import { initAppShell } from "../../core/app-shell.js";
import { showToast } from "../../modules/toast-manager.js";
import { getTimeContext } from "../../modules/time-tracking/time-context.js";
import { formatClock, formatHoursAndMinutes, sumSeconds } from "../../modules/time-tracking/duration-utils.js";
import {
    getElapsedSeconds,
    getTimer,
    pauseTimer,
    resumeTimer,
    startTimer,
    subscribeToTimer
} from "../../modules/time-tracking/timer-service.js";
import {
    addDays,
    formatShortDate,
    getWeekRange,
    listDays,
    resolveTimeZone,
    toDateKey,
    todayKey,
    weekdayLabel
} from "../../modules/dates/date-utils.js";
import { getProjects, getTasks } from "../../services/mock/mock-planning-seed.js";
import { TIME_ENTRIES_CHANGE_EVENT, deleteTimeEntry, listTimeEntries } from "../../services/mock/mock-time-entries-service.js";
import { loadDemoEntries } from "../../services/mock/mock-time-entries-demo.js";


const RECENT_LIMIT = 5;
const SECONDS_PER_HOUR = 3600;
const PROJECT_COLORS = ["var(--tf-brand-bg)", "var(--tf-olive)", "var(--tf-sage)", "var(--tf-terracotta)"];

/* Pages other than this one become links when they are built.
   Add the key here (data-page in the HTML) to switch a link on. */
const READY_PAGES = new Set([]);

const ICONS = {
    clock: `<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />`,
    pause: `<path d="M9 5v14M15 5v14" />`,
    play: `<path d="M7 4l13 8-13 8z" />`,
    stop: `<rect x="5" y="5" width="14" height="14" rx="2" />`,
    calendar: `<rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" />`,
    coins: `<ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />`,
    ban: `<circle cx="12" cy="12" r="9" /><path d="M6 6l12 12" />`,
    check: `<path d="m5 12.5 4.5 4.5L19 7.5" />`,
    scale: `<path d="M12 4v16M7 20h10M5 7h14" /><path d="m5 7-3 7a3 3 0 0 0 6 0Z" /><path d="m19 7-3 7a3 3 0 0 0 6 0Z" />`,
    folder: `<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />`,
    history: `<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" /><path d="M3.5 4v4.5H8M12 7.5V12l3 2" />`,
    filter: `<path d="M4 5h16l-6 7.5V19l-4-2v-4.5Z" />`,
    more: `<circle cx="12" cy="5" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="12" cy="19" r="1.4" />`
};

const RANGE_LABELS = { "this-week": "This Week", "last-week": "Last Week", custom: "Custom Range" };
const BREAKDOWN_TITLES = { "this-week": "This Week Breakdown", "last-week": "Last Week Breakdown", custom: "Daily Breakdown" };

const state = {
    preset: "this-week",
    customRange: null,
    pick: { projectId: "", taskId: "" }
};

let context = null;
let timeZone = "UTC";
let projects = [];
let tasks = [];

const el = (id) => document.getElementById(id);


/* ----------------------------------------
   Helpers
---------------------------------------- */

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}


function icon(name) {
    return `<svg class="tf-dash-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}


function projectName(projectId) {
    return projects.find((project) => project.id === projectId)?.name || "Unknown project";
}


function taskName(taskId) {
    return taskId ? tasks.find((task) => task.id === taskId)?.title || "Unknown task" : "No task";
}


/** The member's entries with the calendar day each one falls on in their time zone. */
function getEntries() {
    return listTimeEntries({ workspaceId: context.workspaceId, memberId: context.memberId })
        .map((entry) => ({ ...entry, date: toDateKey(entry.startedAt, timeZone) }));
}


function inRange(entries, range) {
    return entries.filter((entry) => entry.date >= range.from && entry.date <= range.to);
}


function secondsOnDay(entries, day) {
    return sumSeconds(entries.filter((entry) => entry.date === day));
}


function weekStart() {
    return context.preferences.weekStart;
}


function getRange() {
    const today = todayKey(timeZone);

    if (state.preset === "last-week") {
        return getWeekRange(today, -1, weekStart());
    }

    if (state.preset === "custom" && state.customRange) {
        return state.customRange;
    }

    return getWeekRange(today, 0, weekStart());
}


function getPreviousRange() {
    const today = todayKey(timeZone);

    if (state.preset === "this-week") {
        return getWeekRange(today, -1, weekStart());
    }

    return state.preset === "last-week" ? getWeekRange(today, -2, weekStart()) : null;
}


function percentOf(part, whole) {
    return whole === 0 ? null : Math.round((part / whole) * 100);
}


function signedDuration(seconds) {
    return `${seconds >= 0 ? "+" : "-"}${formatHoursAndMinutes(Math.abs(seconds))}`;
}


/** Turns page links on only when their page exists, so nothing points to a missing file. */
function applyPageLinks() {
    document.querySelectorAll("[data-page]").forEach((link) => {
        if (READY_PAGES.has(link.dataset.page)) {
            link.href = link.dataset.href;
            link.removeAttribute("aria-disabled");
            link.removeAttribute("title");
        } else {
            link.removeAttribute("href");
            link.setAttribute("aria-disabled", "true");
            link.title = "Coming soon";
        }
    });
}


/* ----------------------------------------
   Timer
---------------------------------------- */

function renderIdleTimer(root) {
    const projectOptions = projects.map((project) => {
        const selected = project.id === state.pick.projectId ? " selected" : "";

        return `<option value="${project.id}"${selected}>${escapeHtml(project.name)}</option>`;
    }).join("");

    const taskOptions = tasks
        .filter((task) => task.projectId === state.pick.projectId)
        .map((task) => {
            const selected = task.id === state.pick.taskId ? " selected" : "";

            return `<option value="${task.id}"${selected}>${escapeHtml(task.title)}</option>`;
        }).join("");

    root.innerHTML = `
        <div class="tf-dash-ring" data-status="idle">${icon("clock")}</div>
        <span class="tf-dash-timer-divider" aria-hidden="true"></span>

        <div class="tf-dash-timer-info">
            <span>Active Timer</span>
            <strong>No timer running</strong>
            <span class="tf-dash-time tf-dash-time--idle">00:00:00</span>
        </div>

        <div class="tf-dash-timer-form">
            <div class="tf-dash-field">
                <label for="dash-pick-project">Project</label>
                <select id="dash-pick-project">
                    <option value="">Select project</option>${projectOptions}
                </select>
            </div>

            <div class="tf-dash-field">
                <label for="dash-pick-task">Task (optional)</label>
                <select id="dash-pick-task"${state.pick.projectId ? "" : " disabled"}>
                    <option value="">No task</option>${taskOptions}
                </select>
            </div>

            <button class="tf-dash-btn tf-dash-btn--primary" type="button" data-timer="start"${state.pick.projectId ? "" : " disabled"}>
                Start timer
            </button>
        </div>`;
}


function renderActiveTimer(root, timer) {
    const isRunning = timer.status === "running";
    const title = timer.taskId ? taskName(timer.taskId) : projectName(timer.projectId);

    root.innerHTML = `
        <div class="tf-dash-ring" data-status="${timer.status}">${icon(isRunning ? "pause" : "play")}</div>
        <span class="tf-dash-timer-divider" aria-hidden="true"></span>

        <div class="tf-dash-timer-info">
            <strong class="tf-dash-timer-title">${escapeHtml(title)}</strong>
            ${timer.taskId ? `<span class="tf-dash-timer-project">${icon("folder")}${escapeHtml(projectName(timer.projectId))}</span>` : `<span class="tf-dash-timer-project">${icon("folder")}Project timer</span>`}
        </div>

        <span class="tf-dash-live ${isRunning ? "" : "tf-dash-live--paused"}">${isRunning ? "Running" : "Paused"}</span>
        <span class="tf-dash-timer-divider" aria-hidden="true"></span>
        <time class="tf-dash-time" id="dash-clock">${formatClock(getElapsedSeconds(timer))}</time>
        <span class="tf-dash-timer-divider" aria-hidden="true"></span>

        <div class="tf-dash-timer-actions">
            <button class="tf-dash-btn tf-dash-btn--outline" type="button" data-timer="${isRunning ? "pause" : "resume"}">
                ${icon(isRunning ? "pause" : "play")}${isRunning ? "Pause" : "Resume"}
            </button>
            <button class="tf-dash-btn tf-dash-btn--terracotta" type="button" data-timer="stop">
                ${icon("stop")}Stop
            </button>
        </div>`;
}


function renderTimer() {
    const timer = getTimer(context.memberId);
    const root = el("dash-timer");

    if (timer.status === "idle") {
        renderIdleTimer(root);
    } else {
        renderActiveTimer(root, timer);
    }

    const isActive = timer.status !== "idle";

    el("dash-side-project").textContent = isActive ? projectName(timer.projectId) : "None";
    el("dash-side-task").textContent = isActive ? taskName(timer.taskId) : "None";
}


/** Redraws only the clock. The time itself is calculated from timestamps. */
function tickClock() {
    const clock = el("dash-clock");
    const timer = getTimer(context.memberId);

    if (clock && timer.status === "running") {
        clock.textContent = formatClock(getElapsedSeconds(timer));
    }
}





function handleTimerClick(event) {
    const button = event.target.closest("[data-timer]");

    if (!button) {
        return;
    }

    const action = button.dataset.timer;

    if (action === "pause") {
        pauseTimer(context.memberId);
    } else if (action === "resume") {
        resumeTimer(context.memberId);
    } else if (action === "stop") {
        location.assign("active-timer.html?review=1");
    } else if (action === "start") {
        const result = startTimer({
            workspaceId: context.workspaceId,
            projectId: state.pick.projectId,
            taskId: state.pick.taskId || null,
            memberId: context.memberId
        });

        if (!result.ok) {
            showToast("A timer is already active.");
        }
    }
}


function handleTimerChange(event) {
    if (event.target.id === "dash-pick-project") {
        state.pick = { projectId: event.target.value, taskId: "" };
    } else if (event.target.id === "dash-pick-task") {
        state.pick.taskId = event.target.value;
    } else {
        return;
    }

    renderTimer();
    el(event.target.id).focus();
}


/* ----------------------------------------
   Stats
---------------------------------------- */

function sparkline(values) {
    const max = Math.max(...values, 1);
    const step = values.length > 1 ? 78 / (values.length - 1) : 0;
    const points = values.map((value, index) => `${(index * step).toFixed(1)},${(36 - (value / max) * 32).toFixed(1)}`);

    return `<svg class="tf-dash-spark" viewBox="0 0 78 40" aria-hidden="true"><polyline points="${points.join(" ")}" /></svg>`;
}


function describeChange(totalSeconds, entries) {
    const previous = getPreviousRange();

    if (!previous) {
        return "No comparison for a custom range";
    }

    const label = state.preset === "this-week" ? "last week" : "the week before";
    const before = sumSeconds(inRange(entries, previous));

    if (before === 0) {
        return `No entries ${label}`;
    }

    const change = Math.round(((totalSeconds - before) / before) * 100);

    return `${change >= 0 ? "+" : ""}${change}% vs ${label}`;
}


function renderStats(entries) {
    const range = getRange();
    const rangeEntries = inRange(entries, range);
    const total = sumSeconds(rangeEntries);
    const billable = sumSeconds(rangeEntries.filter((entry) => entry.isBillable));
    const nonBillable = total - billable;

    const today = todayKey(timeZone);
    const todaySeconds = secondsOnDay(entries, today);
    const yesterdaySeconds = secondsOnDay(entries, addDays(today, -1));
    const lastSeven = listDays({ from: addDays(today, -6), to: today }).map((day) => secondsOnDay(entries, day));
    const rangeDays = listDays(range).slice(-7).map((day) => secondsOnDay(rangeEntries, day));

    const billablePercent = percentOf(billable, total);
    const nonBillablePercent = percentOf(nonBillable, total);

    el("dash-stats").innerHTML = `
        <article class="tf-dash-stat">
            <span class="tf-dash-stat__icon tf-dash-stat__icon--calendar">${icon("calendar")}</span>
            <div class="tf-dash-stat__body">
                <span class="tf-dash-stat__label">Today</span>
                <span class="tf-dash-stat__value">${formatHoursAndMinutes(todaySeconds)}</span>
                <span class="tf-dash-stat__note">${signedDuration(todaySeconds - yesterdaySeconds)} vs yesterday</span>
            </div>
        </article>

        <article class="tf-dash-stat">
            <span class="tf-dash-stat__icon tf-dash-stat__icon--clock">${icon("clock")}</span>
            <div class="tf-dash-stat__body">
                <span class="tf-dash-stat__label">${RANGE_LABELS[state.preset]}</span>
                <span class="tf-dash-stat__value">${formatHoursAndMinutes(total)}</span>
                <span class="tf-dash-stat__note">${describeChange(total, entries)}</span>
            </div>
        </article>

        <article class="tf-dash-stat">
            <span class="tf-dash-stat__icon tf-dash-stat__icon--check">${icon("check")}</span>
            <div class="tf-dash-stat__body">
                <span class="tf-dash-stat__label">Billable</span>
                <span class="tf-dash-stat__value">${formatHoursAndMinutes(billable)}</span>
                <span class="tf-dash-stat__note">${billablePercent === null ? "N/A" : `${billablePercent}% of total`}</span>
                <span class="tf-dash-meter"><span style="width:${billablePercent || 0}%"></span></span>
            </div>
        </article>

        <article class="tf-dash-stat">
            <span class="tf-dash-stat__icon tf-dash-stat__icon--warm">${icon("scale")}</span>
            <div class="tf-dash-stat__body">
                <span class="tf-dash-stat__label">Non-billable</span>
                <span class="tf-dash-stat__value">${formatHoursAndMinutes(nonBillable)}</span>
                <span class="tf-dash-stat__note">${nonBillablePercent === null ? "N/A" : `${nonBillablePercent}% of total`}</span>
                <span class="tf-dash-meter tf-dash-meter--warm"><span style="width:${nonBillablePercent || 0}%"></span></span>
            </div>
        </article>`;
}


/* ----------------------------------------
   Recent entries
---------------------------------------- */

function renderRecent(entries) {
    const rows = entries.slice(0, RECENT_LIMIT);
    const hasEntries = entries.length > 0;

    el("dash-recent-wrap").hidden = !hasEntries;
    el("dash-recent-empty").hidden = hasEntries;

    el("dash-recent-body").innerHTML = rows.map((entry) => {
        const colorIndex = Math.max(0, projects.findIndex((project) => project.id === entry.projectId));
        const pill = entry.isBillable
            ? `<span class="tf-dash-pill tf-dash-pill--yes">Billable</span>`
            : `<span class="tf-dash-pill tf-dash-pill--no">Non-billable</span>`;

        return `
            <tr>
                <td><span class="tf-dash-dot" style="background-color:${PROJECT_COLORS[colorIndex % PROJECT_COLORS.length]}"></span>${escapeHtml(projectName(entry.projectId))}</td>
                <td>${escapeHtml(taskName(entry.taskId))}</td>
                <td class="tf-dash-num">${formatHoursAndMinutes(entry.durationSeconds)}</td>
                <td>${formatShortDate(entry.date)}</td>
                <td>${pill}</td>
                <td class="tf-dash-more-cell"><button class="tf-dash-more" type="button" data-entry-menu="${escapeHtml(entry.id)}" aria-label="Entry actions" aria-haspopup="menu">${icon("more")}</button></td>
            </tr>`;
    }).join("");
}


/* ----------------------------------------
   Hours by project + daily breakdown
---------------------------------------- */

function renderProjectBars(entries) {
    const rangeEntries = inRange(entries, getRange());

    const totals = projects
        .map((project) => ({
            title: project.name,
            seconds: sumSeconds(rangeEntries.filter((entry) => entry.projectId === project.id))
        }))
        .filter((row) => row.seconds > 0)
        .sort((a, b) => b.seconds - a.seconds);

    const others = sumSeconds(totals.slice(3));
    const rows = others > 0 ? [...totals.slice(0, 3), { title: "Others", seconds: others }] : totals.slice(0, 3);

    if (rows.length === 0) {
        el("dash-bars").innerHTML = `<p class="tf-dash-note">No time recorded in this range.</p>`;

        return;
    }

    const maxSeconds = Math.max(...rows.map((row) => row.seconds));
    const maxHours = Math.max(2, Math.ceil(maxSeconds / SECONDS_PER_HOUR / 2) * 2);
    const tickStep = maxHours <= 6 ? 1 : 2;
    const ticks = [];

    for (let hour = 0; hour <= maxHours; hour += tickStep) {
        ticks.push(`<li>${hour}h</li>`);
    }

    const bars = rows.map((row, index) => {
        const width = (row.seconds / SECONDS_PER_HOUR / maxHours) * 100;

        return `
            <div class="tf-dash-bar-row">
                <span>${escapeHtml(row.title)}</span>
                <span class="tf-dash-bar-track"><span class="tf-dash-bar" style="width:${width}%;background-color:${PROJECT_COLORS[index]}"></span></span>
                <strong>${formatHoursAndMinutes(row.seconds)}</strong>
            </div>`;
    });

    el("dash-bars").innerHTML = `${bars.join("")}
        <div class="tf-dash-axis"><span></span><ol aria-hidden="true">${ticks.join("")}</ol><span></span></div>`;
}


function renderBreakdown(entries) {
    const range = getRange();
    const days = listDays(range);
    const rangeEntries = inRange(entries, range);

    el("dash-breakdown-title").textContent = BREAKDOWN_TITLES[state.preset];

    if (days.length > 7) {
        el("dash-days").innerHTML = `<li class="tf-dash-days__note">Daily breakdown is shown for ranges up to 7 days.</li>`;

        return;
    }

    const values = days.map((day) => secondsOnDay(rangeEntries, day));
    const max = Math.max(...values, 1);

    el("dash-days").innerHTML = days.map((day, index) => {
        const seconds = values[index];
        const height = seconds === 0 ? 4 : Math.max(8, Math.round((seconds / max) * 100));
        const hours = seconds === 0 ? "0h" : `${Math.round((seconds / SECONDS_PER_HOUR) * 10) / 10}h`;
        const isToday = day === todayKey(timeZone);

        return `<li class="${isToday ? "is-today" : ""}"><span class="tf-dash-col__value">${hours}</span><span class="tf-dash-col__bar" style="height:${height}%"></span><strong>${weekdayLabel(day)}</strong></li>`;
    }).join("");
}


function renderAll() {
    const entries = getEntries();

    renderStats(entries);
    renderRecent(entries);
    renderProjectBars(entries);
    renderBreakdown(entries);
}


/* ----------------------------------------
   Range controls
---------------------------------------- */

function setPreset(preset) {
    state.preset = preset;

    document.querySelectorAll("[data-range]").forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.range === preset));
    });

    const label = el("dash-range-label");

    if (label) {
        label.textContent = RANGE_LABELS[preset];
    }

    renderAll();
}


function applyCustomRange(event) {
    event.preventDefault();

    const from = el("dash-from").value;
    const to = el("dash-to").value;
    const error = el("dash-custom-error");
    let message = "";

    if (!from || !to) {
        message = "Choose both a start and an end date.";
    } else if (to < from) {
        message = "The end date must be on or after the start date.";
    }

    error.textContent = message;
    error.hidden = !message;

    if (!message) {
        state.customRange = { from, to };
        setPreset("custom");
    }
}


function handleRangeClick(button) {
    const panel = el("dash-custom") || { hidden: true };

    if (button.dataset.range === "custom") {
        panel.hidden = !panel.hidden;
        button.setAttribute("aria-expanded", String(!panel.hidden));

        if (state.customRange) {
            setPreset("custom");
        }

        return;
    }

    panel.hidden = true;
    el("dash-custom-toggle")?.setAttribute("aria-expanded", "false");
    setPreset(button.dataset.range);
}


/* ----------------------------------------
   Start
---------------------------------------- */

function bindEvents() {
    el("dash-timer").addEventListener("click", handleTimerClick);
    el("dash-timer").addEventListener("change", handleTimerChange);

    document.querySelectorAll("[data-range]").forEach((button) => {
        button.addEventListener("click", () => handleRangeClick(button));
    });

    el("dash-custom")?.addEventListener("submit", applyCustomRange);

    el("dash-load-demo").addEventListener("click", () => {
        const result = loadDemoEntries(context);

        showToast(result.ok
            ? `Loaded ${result.created} demo entries.`
            : "No tasks are assigned to you in this workspace, so there is nothing to load.");
    });

    bindRowMenu();

    subscribeToTimer(context.memberId, renderTimer);
    window.addEventListener(TIME_ENTRIES_CHANGE_EVENT, renderAll);
    window.addEventListener("storage", renderAll);

    const clockHandle = window.setInterval(tickClock, 1000);

    window.addEventListener("pagehide", () => window.clearInterval(clockHandle));
}


let menuEntryId = null;

function closeRowMenu() {
    const menu = el("entry-row-menu");

    if (menu) {
        menu.hidden = true;
    }

    menuEntryId = null;
}


function bindRowMenu() {
    const menu = el("entry-row-menu");
    const dialog = el("delete-entry-dialog");

    if (!menu) {
        return;
    }

    el("dash-recent-body").addEventListener("click", (event) => {
        const trigger = event.target.closest("[data-entry-menu]");

        if (!trigger) {
            return;
        }

        event.stopPropagation();

        if (menuEntryId === trigger.dataset.entryMenu && !menu.hidden) {
            closeRowMenu();

            return;
        }

        menuEntryId = trigger.dataset.entryMenu;

        const box = trigger.getBoundingClientRect();

        menu.hidden = false;
        menu.style.position = "fixed";
        menu.style.top = `${Math.min(box.bottom + 6, window.innerHeight - menu.offsetHeight - 8)}px`;
        menu.style.left = `${Math.max(8, box.right - menu.offsetWidth)}px`;
        menu.style.zIndex = "60";
    });

    document.addEventListener("click", (event) => {
        if (!event.target.closest("#entry-row-menu")) {
            closeRowMenu();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeRowMenu();
        }
    });

    menu.addEventListener("click", (event) => {
        const action = event.target.closest("[data-row-action]")?.dataset.rowAction;
        const entryId = menuEntryId;

        closeRowMenu();

        if (action === "view") {
            location.assign("entries.html");
        } else if (action === "delete" && dialog && entryId) {
            const entry = getEntries().find((item) => item.id === entryId);

            el("delete-entry-message").textContent = entry
                ? `Delete ${formatHoursAndMinutes(entry.durationSeconds)} on ${projectName(entry.projectId)}? This cannot be undone.`
                : "Delete this time entry?";
            dialog.dataset.entryId = entryId;
            dialog.showModal();
        }
    });

    el("delete-entry-cancel")?.addEventListener("click", () => dialog.close());

    el("delete-entry-confirm")?.addEventListener("click", () => {
        const result = deleteTimeEntry(context.workspaceId, dialog.dataset.entryId);

        dialog.close();
        showToast(result.ok ? "Time entry deleted." : "That entry no longer exists.");
        renderAll();
    });
}


function init() {
    if (!initAppShell()) {
        return;
    }

    applyPageLinks();

    context = getTimeContext();

    if (!context || !context.workspaceId) {
        el("dash-content").hidden = true;
        el("dash-actions").hidden = true;
        el("dash-no-workspace").hidden = false;

        return;
    }

    timeZone = resolveTimeZone(context.preferences);
    projects = getProjects(context.workspaceId);
    tasks = getTasks(context.workspaceId);

    bindEvents();
    renderTimer();
    renderAll();
}


init();