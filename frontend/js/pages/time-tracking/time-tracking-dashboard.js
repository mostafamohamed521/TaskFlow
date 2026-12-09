/* ========================================
   TIME TRACKING DASHBOARD CONTROLLER (Screen 01)
   Derives all KPIs, recent entries, project hours, and week
   breakdown directly from canonical mock-time-entries-service.
   Uses the shared integer-second timer-service.
======================================== */

import { getSession, signOut } from "../../services/mock/mock-auth-service.js";
import { getProjects, getTasks, getWorkspaces } from "../../services/mock/mock-planning-seed.js";
import {
    TIME_ENTRIES_CHANGE_EVENT,
    addTimeEntry,
    deleteTimeEntry,
    getTimeEntry,
    listTimeEntries,
    saveTimerSession
} from "../../services/mock/mock-time-entries-service.js";
import {
    clearMemberEntries,
    ensureDemoEntriesSeeded,
    loadDemoEntries
} from "../../services/mock/mock-time-entries-demo.js";
import { getTimeContext, memberIdFromEmail } from "../../modules/time-tracking/time-context.js";
import {
    formatClock,
    formatHoursAndMinutes,
    parseDurationInput
} from "../../modules/time-tracking/duration-utils.js";
import {
    beginTimerReview,
    cancelTimerReview,
    discardTimer,
    getElapsedSeconds,
    getTimer,
    pauseTimer,
    resumeTimer,
    startTimer,
    stopTimer,
    subscribeToTimer,
    updateTimerMeta
} from "../../modules/time-tracking/timer-service.js";
import {
    annotateEntryDates,
    computeDailyBreakdown,
    computeDashboardSummary,
    computeProjectBreakdown,
    filterEntriesByRange,
    filterRecentEntries,
    formatCompactHours
} from "../../modules/time-tracking/dashboard-metrics.js";
import {
    formatFullDate,
    formatShortDate,
    getWeekRange,
    resolveTimeZone,
    todayKey,
    zonedTimeToDate
} from "../../modules/dates/date-utils.js";
import { showToast } from "../../modules/toast-manager.js";


const RECENT_LIMIT = 4;
const MAX_DURATION_SECONDS = 24 * 3600;
const INITIAL_LOAD_MS = 180;
const PROJECT_FALLBACK_COLORS = ["#2E7D32", "#C96F4A", "#2B6CB0", "#4CAF7B"];

const ICONS = {
    pause: `<path d="M9 5v14M15 5v14" />`,
    play: `<path d="M7 5l12 7-12 7z" />`,
    stop: `<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" />`,
    clock: `<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />`,
    folder: `<path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H10l2 2h6.5A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5Z" />`,
    calendar: `<rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" />`,
    checkCircle: `<circle cx="12" cy="12" r="9" /><path d="m8.5 12.2 2.4 2.4 4.8-5" />`,
    scale: `<path d="M12 4v16M7 20h10M5 8h14M5 8l-2 5h4l-2-5ZM19 8l-2 5h4l-2-5Z" />`,
    kebab: `<circle cx="12" cy="5.5" r="1.5" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" /><circle cx="12" cy="18.5" r="1.5" fill="currentColor" stroke="none" />`
};

const state = {
    context: null,
    isAuthenticated: false,
    timeZone: "Africa/Cairo",
    projects: [],
    tasks: [],
    periodMode: "week",
    weekOffset: 0,
    customRange: null,
    filters: {
        projectId: "",
        billable: "all",
        search: ""
    },
    idlePick: {
        projectId: "",
        taskId: "",
        error: ""
    },
    manualMode: "range",
    activeMenuEntryId: null,
    pendingDeleteEntryId: null,
    menuTrigger: null,
    tickIntervalId: null
};

const el = (id) => document.getElementById(id);


/* ========================================
   HELPERS
======================================== */

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}


function svgIcon(name, className = "") {
    const cls = className ? ` class="${className}"` : "";

    return `<svg${cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}


function findProject(projectId) {
    return state.projects.find((item) => item.id === projectId) || null;
}


function findTask(taskId) {
    return state.tasks.find((item) => item.id === taskId) || null;
}


function getProjectColor(projectId) {
    const index = state.projects.findIndex((item) => item.id === projectId);
    const project = index >= 0 ? state.projects[index] : null;

    return project?.color || PROJECT_FALLBACK_COLORS[Math.max(0, index) % PROJECT_FALLBACK_COLORS.length];
}


function resolveEntryLabels(entry) {
    const project = findProject(entry.projectId);
    const task = entry.taskId ? findTask(entry.taskId) : null;

    return {
        projectName: project ? project.name : "Unknown project",
        taskTitle: task ? task.title : (entry.note || "General work")
    };
}


function getActiveRange() {
    const today = todayKey(state.timeZone);

    if (state.periodMode === "custom" && state.customRange) {
        return state.customRange;
    }

    return getWeekRange(today, state.weekOffset, "monday");
}


function getPeriodLabelText() {
    if (state.periodMode === "custom" && state.customRange) {
        return `${formatShortDate(state.customRange.from)} \u2013 ${formatShortDate(state.customRange.to)}`;
    }

    if (state.weekOffset === 0) {
        return "This Week";
    }

    if (state.weekOffset === -1) {
        return "Last Week";
    }

    const range = getActiveRange();

    return `${formatShortDate(range.from)} \u2013 ${formatShortDate(range.to)}`;
}


function getSummaryPeriodHeading() {
    if (state.periodMode === "custom") {
        return "Custom Range";
    }

    if (state.weekOffset === 0) {
        return "This Week";
    }

    if (state.weekOffset === -1) {
        return "Last Week";
    }

    return "Selected Week";
}


/* ========================================
   CONTEXT & WORKSPACE SETUP
======================================== */

function createDemoPreviewContext(workspaceOverride = null) {
    const workspaces = getWorkspaces();
    const chosen = workspaceOverride
        ? workspaces.find((item) => item.id === workspaceOverride) || workspaces[0]
        : workspaces[0];

    return {
        email: chosen.id === "workspace-my-creative-studio" ? "mr@demo.example" : "team@demo.example",
        name: chosen.id === "workspace-my-creative-studio" ? "Mostafa R." : "Demo Member",
        role: "owner",
        workspaceId: chosen.id,
        workspaceName: chosen.name,
        workspaceType: chosen.type,
        memberId: chosen.defaultMemberId || memberIdFromEmail("mr@demo.example"),
        preferences: {
            timeZone: "Africa/Cairo",
            weekStart: "monday"
        }
    };
}


function resolveInitialContext() {
    const session = getSession();

    if (session && session.workspaceType === "client") {
        window.location.replace("../../auth/access-denied.html");

        return null;
    }

    if (session) {
        state.isAuthenticated = true;

        const timeContext = getTimeContext();

        if (!timeContext) {
            return createDemoPreviewContext();
        }

        const workspaces = getWorkspaces();
        const matchingWs = workspaces.find((item) => item.id === timeContext.workspaceId);

        return {
            ...timeContext,
            workspaceType: session.workspaceType
                ? session.workspaceType.charAt(0).toUpperCase() + session.workspaceType.slice(1)
                : (matchingWs?.type || "Personal")
        };
    }

    state.isAuthenticated = false;

    return createDemoPreviewContext();
}


function loadWorkspaceCatalog(workspaceId) {
    state.projects = getProjects(workspaceId);
    state.tasks = getTasks(workspaceId);
    state.idlePick = {
        projectId: state.projects[0]?.id || "",
        taskId: "",
        error: ""
    };
}


function syncShellIdentity() {
    const ctx = state.context;

    if (!ctx) {
        return;
    }

    el("sidebar-workspace-name").textContent = ctx.workspaceName || "No workspace";
    el("sidebar-workspace-type").textContent = ctx.workspaceType || "Workspace";
    el("menu-user-name").textContent = "Mostafa R.";
    el("menu-user-email").textContent = "Demo Preview Mode";

    document.querySelectorAll("[data-shell='avatar']").forEach((avatarEl) => {
        avatarEl.textContent = "MR";
    });

    const listEl = el("workspace-list");
    const workspaces = getWorkspaces();

    listEl.innerHTML = workspaces.map((ws) => {
        const selected = ws.id === ctx.workspaceId;

        return `
            <li>
                <button type="button" role="option" data-switch-workspace="${ws.id}" aria-selected="${selected}">
                    <span>${escapeHtml(ws.name)}</span>
                    <small>${escapeHtml(ws.type)}</small>
                </button>
            </li>`;
    }).join("");
}


/* ========================================
   RENDER: ACTIVE TIMER
======================================== */

function renderTimerBanner() {
    const root = el("dash-timer");

    if (!state.context || !state.context.workspaceId) {
        return;
    }

    const timer = getTimer(state.context.memberId);
    const isIdle = timer.status === "idle";

    if (isIdle) {
        renderIdleTimer(root);

        return;
    }

    const project = findProject(timer.projectId);
    const task = timer.taskId ? findTask(timer.taskId) : null;
    const isRunning = timer.status === "running";
    const statusLabel = timer.status === "review" ? "IN REVIEW" : (isRunning ? "RUNNING" : "PAUSED");
    const pillClass = isRunning ? "tf-status-pill--running" : "tf-status-pill--paused";
    const ringIcon = isRunning ? svgIcon("pause") : svgIcon("play");

    const projectOptions = state.projects.map((item) => {
        const selected = item.id === timer.projectId ? " selected" : "";

        return `<option value="${item.id}"${selected}>${escapeHtml(item.name)}</option>`;
    }).join("");

    root.innerHTML = `
        <div class="tf-dash-ring" data-status="${timer.status}">${ringIcon}</div>

        <div class="tf-dash-timer-main">
            <p class="tf-dash-timer-task">${escapeHtml(task ? task.title : (project ? project.name : "Active work session"))}</p>
            <div class="tf-dash-timer-project-row">
                ${svgIcon("folder")}
                <label class="tf-visually-hidden" for="active-timer-project">Active project</label>
                <select class="tf-dash-inline-select" id="active-timer-project">
                    ${projectOptions || `<option value="">${escapeHtml(project?.name || "Workspace Project")}</option>`}
                </select>
            </div>
        </div>

        <div class="tf-dash-timer-status-col">
            <span class="tf-status-pill ${pillClass}">
                <span class="tf-status-pill__dot" aria-hidden="true"></span>
                <span>${statusLabel}</span>
            </span>

            <time class="tf-dash-clock" id="dash-clock" role="timer" aria-live="off">${formatClock(getElapsedSeconds(timer))}</time>
        </div>

        <span class="tf-dash-timer-divider" aria-hidden="true"></span>

        <div class="tf-dash-timer-actions">
            ${isRunning
                ? `<button class="tf-dash-btn tf-dash-btn--outline" type="button" data-timer-action="pause">${svgIcon("pause")}<span>Pause</span></button>`
                : `<button class="tf-dash-btn tf-dash-btn--outline" type="button" data-timer-action="resume">${svgIcon("play")}<span>Resume</span></button>`}
            <button class="tf-dash-btn tf-dash-btn--terracotta" type="button" data-timer-action="stop">${svgIcon("stop")}<span>Stop</span></button>
        </div>`;
}


function renderIdleTimer(root) {
    const selectedProjectId = state.idlePick.projectId;
    const availableTasks = state.tasks.filter((task) => task.projectId === selectedProjectId);
    const projectOptions = state.projects.map((project) => {
        const selected = project.id === selectedProjectId ? " selected" : "";

        return `<option value="${project.id}"${selected}>${escapeHtml(project.name)}</option>`;
    }).join("");
    const taskOptions = availableTasks.map((task) => {
        const selected = task.id === state.idlePick.taskId ? " selected" : "";

        return `<option value="${task.id}"${selected}>${escapeHtml(task.title)}</option>`;
    }).join("");
    const hasError = Boolean(state.idlePick.error);
    const projectInvalid = hasError && !selectedProjectId ? ` aria-invalid="true"` : "";
    const taskInvalid = hasError && !state.idlePick.taskId ? ` aria-invalid="true"` : "";

    root.innerHTML = `
        <div class="tf-dash-ring" data-status="idle">${svgIcon("clock")}</div>

        <div class="tf-dash-timer-idle-fields">
            <div class="tf-dash-timer-idle-field">
                <label for="idle-project-select">Project</label>
                <select id="idle-project-select"${projectInvalid}>
                    <option value="">Select project</option>${projectOptions}
                </select>
            </div>

            <div class="tf-dash-timer-idle-field">
                <label for="idle-task-select">Task</label>
                <select id="idle-task-select"${selectedProjectId ? "" : " disabled"}${taskInvalid}>
                    <option value="">Select task</option>${taskOptions}
                </select>
            </div>
        </div>

        <div class="tf-dash-timer-status-col">
            <span class="tf-status-pill tf-status-pill--idle">
                <span class="tf-status-pill__dot" aria-hidden="true"></span>
                <span>IDLE</span>
            </span>

            <time class="tf-dash-clock tf-dash-clock--idle" id="dash-clock" role="timer" aria-live="off">00:00:00</time>
        </div>

        <span class="tf-dash-timer-divider" aria-hidden="true"></span>

        <div class="tf-dash-timer-actions">
            <button class="tf-dash-btn tf-dash-btn--forest" type="button" data-timer-action="start">${svgIcon("play")}<span>Start</span></button>
        </div>

        ${hasError ? `<p class="tf-dash-timer-error" id="timer-validation-error" role="alert">${escapeHtml(state.idlePick.error)}</p>` : ""}`;
}


function tickTimerClock() {
    if (!state.context) {
        return;
    }

    const clock = el("dash-clock");
    const timer = getTimer(state.context.memberId);

    if (clock && timer.status === "running") {
        clock.textContent = formatClock(getElapsedSeconds(timer));
    }
}


/* ========================================
   RENDER: SUMMARY, ENTRIES & CHARTS
======================================== */

function renderSummaryCards(summary) {
    const weekTitle = getSummaryPeriodHeading();

    el("dash-stats").innerHTML = `
        <article class="tf-dash-stat">
            <span class="tf-dash-stat__icon">${svgIcon("calendar")}</span>
            <div class="tf-dash-stat__body">
                <span class="tf-dash-stat__label">Today</span>
                <span class="tf-dash-stat__value">${formatHoursAndMinutes(summary.todaySeconds)}</span>
            </div>
        </article>

        <article class="tf-dash-stat">
            <span class="tf-dash-stat__icon">${svgIcon("clock")}</span>
            <div class="tf-dash-stat__body">
                <span class="tf-dash-stat__label">${escapeHtml(weekTitle)}</span>
                <span class="tf-dash-stat__value">${formatHoursAndMinutes(summary.periodSeconds)}</span>
            </div>
        </article>

        <article class="tf-dash-stat">
            <span class="tf-dash-stat__icon">${svgIcon("checkCircle")}</span>
            <div class="tf-dash-stat__body">
                <span class="tf-dash-stat__label">Billable</span>
                <span class="tf-dash-stat__value">${formatHoursAndMinutes(summary.billableSeconds)}</span>
            </div>
        </article>

        <article class="tf-dash-stat">
            <span class="tf-dash-stat__icon tf-dash-stat__icon--warm">${svgIcon("scale")}</span>
            <div class="tf-dash-stat__body">
                <span class="tf-dash-stat__label">Non-billable</span>
                <span class="tf-dash-stat__value">${formatHoursAndMinutes(summary.nonBillableSeconds)}</span>
            </div>
        </article>`;
}


function renderRecentEntries(allEntries, rangeEntries) {
    const filtered = filterRecentEntries(rangeEntries, state.filters, resolveEntryLabels);
    const rows = filtered.slice(0, RECENT_LIMIT);
    const hasWorkspaceEntries = allEntries.length > 0;
    const hasMatches = rows.length > 0;

    el("dash-zero-state").hidden = hasWorkspaceEntries;
    el("dash-lower").hidden = !hasWorkspaceEntries;
    el("dash-recent-wrap").hidden = !hasMatches;
    el("dash-recent-empty").hidden = hasMatches || !hasWorkspaceEntries;

    if (!hasMatches) {
        const hasFilters = Boolean(state.filters.projectId || state.filters.billable !== "all" || state.filters.search.trim());

        el("dash-recent-empty-text").textContent = hasFilters
            ? "No entries match your active search or filters."
            : "No time entries recorded in this date range.";
        el("dash-recent-body").innerHTML = "";

        return;
    }

    el("dash-recent-body").innerHTML = rows.map((entry) => {
        const labels = resolveEntryLabels(entry);
        const dotColor = getProjectColor(entry.projectId);
        const pill = entry.isBillable
            ? `<span class="tf-dash-pill tf-dash-pill--yes">Billable</span>`
            : `<span class="tf-dash-pill tf-dash-pill--no">Non-billable</span>`;

        return `
            <tr>
                <td>
                    <span class="tf-dash-project-cell">
                        <span class="tf-dash-dot" style="background-color:${dotColor}"></span>
                        <span>${escapeHtml(labels.projectName)}</span>
                    </span>
                </td>
                <td>${escapeHtml(labels.taskTitle)}</td>
                <td class="tf-dash-duration-cell">${formatHoursAndMinutes(entry.durationSeconds)}</td>
                <td>${formatFullDate(entry.date)}</td>
                <td>${pill}</td>
                <td class="tf-dash-table__col-actions">
                    <button
                        class="tf-dash-kebab"
                        type="button"
                        data-entry-menu="${entry.id}"
                        aria-haspopup="menu"
                        aria-expanded="false"
                        aria-label="Actions for ${escapeHtml(labels.taskTitle)}"
                    >${svgIcon("kebab")}</button>
                </td>
            </tr>`;
    }).join("");
}


function renderProjectBars(rangeEntries) {
    const container = el("dash-project-bars");
    const rows = computeProjectBreakdown(rangeEntries, state.projects);

    if (rows.length === 0) {
        container.innerHTML = `<p class="tf-dash-note">No project hours recorded in this date range.</p>`;

        return;
    }

    container.innerHTML = rows.map((row) => `
        <div class="tf-dash-bar-row">
            <span class="tf-dash-bar-row__name" title="${escapeHtml(row.name)}">${escapeHtml(row.name)}</span>
            <span class="tf-dash-bar-track" aria-hidden="true">
                <span class="tf-dash-bar-fill" style="width:${row.percentOfMax}%;background-color:${row.color}"></span>
            </span>
            <span class="tf-dash-bar-row__value">${formatHoursAndMinutes(row.seconds)}</span>
        </div>`).join("");
}


function renderWeekBreakdown(rangeEntries, range) {
    const container = el("dash-week-bars");
    const summaryEl = el("dash-week-summary");
    const breakdown = computeDailyBreakdown(rangeEntries, range);

    el("dash-breakdown-title").textContent = state.periodMode === "custom" ? "Daily Breakdown" : "Week Breakdown";

    if (breakdown.isTruncated) {
        container.classList.add("tf-dash-week-chart--note");
        container.innerHTML = `<p class="tf-dash-note">Daily column chart is shown for ranges up to 7 days. Select a 7-day range or week to view daily bars.</p>`;
        summaryEl.textContent = "Daily breakdown unavailable for ranges longer than 7 days.";

        return;
    }

    container.classList.remove("tf-dash-week-chart--note");

    if (breakdown.days.length === 0) {
        container.innerHTML = `<p class="tf-dash-note">No days in selected range.</p>`;
        summaryEl.textContent = "No days in selected range.";

        return;
    }

    const maxSeconds = breakdown.maxSeconds || 1;

    container.innerHTML = breakdown.days.map((day) => {
        const heightPct = day.seconds > 0 ? Math.max(16, Math.round((day.seconds / maxSeconds) * 100)) : 0;
        const barClass = day.seconds > 0 ? "tf-dash-day-col__bar" : "tf-dash-day-col__bar tf-dash-day-col__bar--empty";
        const barStyle = day.seconds > 0 ? ` style="height:${heightPct}%"` : "";

        return `
            <div class="tf-dash-day-col" title="${escapeHtml(day.label)} (${formatFullDate(day.date)}): ${formatHoursAndMinutes(day.seconds)}">
                <span class="tf-dash-day-col__hours">${formatCompactHours(day.seconds)}</span>
                <div class="tf-dash-day-col__bar-wrap">
                    <span class="${barClass}"${barStyle}></span>
                </div>
                <span class="tf-dash-day-col__label">${escapeHtml(day.label)}</span>
            </div>`;
    }).join("");

    summaryEl.textContent = breakdown.days
        .map((day) => `${day.label}: ${formatHoursAndMinutes(day.seconds)}`)
        .join(", ");
}


function renderFilterControls() {
    const projectSelect = el("filter-project-select");
    const billableSelect = el("filter-billable-select");
    const filterBtn = el("entries-filter-btn");
    const activeCount = (state.filters.projectId ? 1 : 0) + (state.filters.billable !== "all" ? 1 : 0);

    projectSelect.innerHTML = `<option value="">All Projects</option>` + state.projects
        .map((project) => `<option value="${project.id}">${escapeHtml(project.name)}</option>`)
        .join("");

    projectSelect.value = state.filters.projectId;
    billableSelect.value = state.filters.billable;
    filterBtn.classList.toggle("tf-dash-filter-btn--active", activeCount > 0);
    el("entries-filter-label").textContent = activeCount > 0 ? `Filter (${activeCount})` : "Filter";
}


function renderPeriodControls() {
    el("period-label").textContent = getPeriodLabelText();

    document.querySelectorAll("[data-range-preset]").forEach((btn) => {
        const preset = btn.dataset.rangePreset;
        const active = (preset === "custom" && state.periodMode === "custom")
            || (preset === "this-week" && state.periodMode === "week" && state.weekOffset === 0)
            || (preset === "last-week" && state.periodMode === "week" && state.weekOffset === -1);

        btn.setAttribute("aria-pressed", String(active));
    });
}


function renderDashboard() {
    if (!state.context || !state.context.workspaceId) {
        return;
    }

    try {
        const rawEntries = listTimeEntries({
            workspaceId: state.context.workspaceId,
            memberId: state.context.memberId
        });
        const allEntries = annotateEntryDates(rawEntries, state.timeZone);
        const range = getActiveRange();
        const rangeEntries = filterEntriesByRange(allEntries, range);
        const today = todayKey(state.timeZone);
        const summary = computeDashboardSummary(allEntries, rangeEntries, today);

        el("dash-error").hidden = true;
        el("dash-content").hidden = false;

        renderPeriodControls();
        renderFilterControls();
        renderTimerBanner();
        renderSummaryCards(summary);
        renderRecentEntries(allEntries, rangeEntries);
        renderProjectBars(rangeEntries);
        renderWeekBreakdown(rangeEntries, range);
    } catch (error) {
        el("dash-content").hidden = true;
        el("dash-error").hidden = false;
        el("dash-error-message").textContent = error?.message || "Unable to read local time entries.";
    }
}


/* ========================================
   TIMER INTERACTIONS & REVIEW FLOW
======================================== */

function openStopReviewModal() {
    const timer = getTimer(state.context.memberId);

    if (timer.status === "idle") {
        return;
    }

    const project = findProject(timer.projectId);
    const task = timer.taskId ? findTask(timer.taskId) : null;

    el("review-project").textContent = project ? project.name : "Unknown project";
    el("review-task").textContent = task ? task.title : "No task selected";
    el("review-duration").textContent = `${formatClock(getElapsedSeconds(timer))} (${formatHoursAndMinutes(getElapsedSeconds(timer))})`;
    el("review-note").value = timer.note || "";
    el("review-billable").checked = timer.isBillable !== false;
    el("review-error").hidden = true;
    el("review-error").textContent = "";

    const dialog = el("stop-review-dialog");

    if (!dialog.open) {
        dialog.showModal();
    }
}


function handleTimerAction(action) {
    const memberId = state.context.memberId;

    if (action === "start") {
        const { projectId, taskId } = state.idlePick;

        if (!projectId || !taskId) {
            state.idlePick.error = !projectId
                ? "Select a project and task before starting the timer."
                : "Select a task before starting the timer.";
            renderTimerBanner();

            const targetId = !projectId ? "idle-project-select" : "idle-task-select";

            el(targetId)?.focus();

            return;
        }

        state.idlePick.error = "";

        const result = startTimer({
            workspaceId: state.context.workspaceId,
            projectId,
            taskId,
            memberId
        });

        if (!result.ok) {
            showToast("A timer is already active.", { type: "warning" });
        } else {
            showToast("Timer started.", { type: "success" });
        }

        renderTimerBanner();

        return;
    }

    if (action === "pause") {
        pauseTimer(memberId);
        renderTimerBanner();
        showToast("Timer paused. Elapsed time is locked.");

        return;
    }

    if (action === "resume") {
        resumeTimer(memberId);
        renderTimerBanner();
        showToast("Timer resumed.");

        return;
    }

    if (action === "stop") {
        const reviewResult = beginTimerReview(memberId);

        if (reviewResult.ok) {
            renderTimerBanner();
            openStopReviewModal();
        }
    }
}


function handleReviewSave(event) {
    event.preventDefault();

    const note = el("review-note").value.trim();
    const isBillable = el("review-billable").checked;

    if (note.length > 500) {
        el("review-error").textContent = "Keep the note under 500 characters.";
        el("review-error").hidden = false;

        return;
    }

    const stopped = stopTimer(state.context.memberId);

    if (!stopped.ok) {
        el("stop-review-dialog").close();

        return;
    }

    const saved = saveTimerSession(stopped.session, { note, isBillable });

    el("stop-review-dialog").close();

    if (saved.ok) {
        const label = resolveEntryLabels(saved.entry).projectName;

        showToast(`Saved ${formatHoursAndMinutes(saved.entry.durationSeconds)} to ${label}.`, { type: "success" });
    } else {
        showToast("Timer ran for less than 1 second, so no entry was created.");
    }

    renderDashboard();
}


function handleReviewKeepTracking() {
    cancelTimerReview(state.context.memberId);
    el("stop-review-dialog").close();
    renderTimerBanner();
    showToast("Timer kept paused. Press Resume to continue.");
}


function handleReviewDiscard() {
    discardTimer(state.context.memberId);
    el("stop-review-dialog").close();
    renderTimerBanner();
    showToast("Active timer discarded without saving.");
}


/* ========================================
   MANUAL ENTRY MODAL (+ Add Time)
======================================== */

function populateManualTasks(projectId, selectedTaskId = "") {
    const taskSelect = el("manual-task");
    const tasksForProject = state.tasks.filter((task) => task.projectId === projectId);

    taskSelect.innerHTML = `<option value="">${projectId ? "Select a task" : "Select a project first"}</option>`
        + tasksForProject.map((task) => `<option value="${task.id}">${escapeHtml(task.title)}</option>`).join("");
    taskSelect.disabled = !projectId;
    taskSelect.value = selectedTaskId;
}


function clearManualErrors() {
    ["project", "task", "date", "time", "duration", "note"].forEach((key) => {
        const errEl = el(`manual-${key}-error`);

        if (errEl) {
            errEl.textContent = "";
            errEl.hidden = true;
        }
    });

    ["manual-project", "manual-task", "manual-date", "manual-start", "manual-end", "manual-duration", "manual-note"]
        .forEach((id) => el(id)?.removeAttribute("aria-invalid"));
}


function computeManualSeconds() {
    if (state.manualMode === "duration") {
        return parseDurationInput(el("manual-duration").value);
    }

    const start = el("manual-start").value;
    const end = el("manual-end").value;

    if (!start || !end) {
        return null;
    }

    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    const diffSeconds = ((eh * 60 + em) - (sh * 60 + sm)) * 60;

    return diffSeconds > 0 ? diffSeconds : -1;
}


function updateManualPreview() {
    const seconds = computeManualSeconds();
    const preview = el("manual-duration-preview");

    if (seconds === null) {
        preview.textContent = "--";

        return;
    }

    if (seconds <= 0) {
        preview.textContent = "Invalid range";

        return;
    }

    preview.textContent = formatHoursAndMinutes(seconds);
}


function openManualEntryModal() {
    const projectSelect = el("manual-project");

    projectSelect.innerHTML = `<option value="">Select a project</option>` + state.projects
        .map((project) => `<option value="${project.id}">${escapeHtml(project.name)}</option>`)
        .join("");

    const defaultProjectId = state.projects[0]?.id || "";

    projectSelect.value = defaultProjectId;
    populateManualTasks(defaultProjectId);

    el("manual-date").value = todayKey(state.timeZone);
    el("manual-start").value = "09:00";
    el("manual-end").value = "10:30";
    el("manual-duration").value = "";
    el("manual-note").value = "";
    el("manual-billable").checked = true;
    state.manualMode = "range";

    clearManualErrors();
    updateManualPreview();
    el("manual-entry-dialog").showModal();
}


function setManualFieldError(errorId, inputIds, message) {
    const errEl = el(errorId);

    errEl.textContent = message;
    errEl.hidden = false;
    inputIds.forEach((id) => el(id)?.setAttribute("aria-invalid", "true"));
}


function handleManualEntrySubmit(event) {
    event.preventDefault();
    clearManualErrors();

    const projectId = el("manual-project").value;
    const taskId = el("manual-task").value;
    const date = el("manual-date").value;
    const startTime = el("manual-start").value;
    const endTime = el("manual-end").value;
    const durationText = el("manual-duration").value.trim();
    const note = el("manual-note").value.trim();
    const isBillable = el("manual-billable").checked;

    let firstInvalid = null;

    if (!projectId) {
        setManualFieldError("manual-project-error", ["manual-project"], "Choose a project.");
        firstInvalid = firstInvalid || el("manual-project");
    }

    if (!taskId) {
        setManualFieldError("manual-task-error", ["manual-task"], "Choose a task.");
        firstInvalid = firstInvalid || el("manual-task");
    }

    if (!date) {
        setManualFieldError("manual-date-error", ["manual-date"], "Choose a work date.");
        firstInvalid = firstInvalid || el("manual-date");
    }

    const durationSeconds = computeManualSeconds();

    if (state.manualMode === "duration") {
        if (durationSeconds === null || durationSeconds < 60 || durationSeconds > MAX_DURATION_SECONDS) {
            setManualFieldError(
                "manual-duration-error",
                ["manual-duration"],
                "Enter a duration between 1m and 24h (e.g. 2h 30m, 1:30, 1.5)."
            );
            firstInvalid = firstInvalid || el("manual-duration");
        }
    } else if (!startTime || !endTime) {
        setManualFieldError(
            "manual-time-error",
            ["manual-start", "manual-end"],
            "Enter start and end times, or type a duration."
        );
        firstInvalid = firstInvalid || el("manual-start");
    } else if (durationSeconds <= 0) {
        setManualFieldError(
            "manual-time-error",
            ["manual-start", "manual-end"],
            "End time must be after start time."
        );
        firstInvalid = firstInvalid || el("manual-end");
    }

    if (note.length > 500) {
        setManualFieldError("manual-note-error", ["manual-note"], "Keep the note under 500 characters.");
        firstInvalid = firstInvalid || el("manual-note");
    }

    if (firstInvalid) {
        firstInvalid.focus();

        return;
    }

    const effectiveStart = state.manualMode === "range" ? startTime : "09:00";
    const startDate = zonedTimeToDate(date, effectiveStart, state.timeZone);
    const endDate = new Date(startDate.getTime() + durationSeconds * 1000);

    const saved = addTimeEntry({
        workspaceId: state.context.workspaceId,
        projectId,
        taskId,
        memberId: state.context.memberId,
        startedAt: startDate.toISOString(),
        endedAt: endDate.toISOString(),
        durationSeconds,
        isBillable,
        note
    });

    if (!saved.ok) {
        showToast("Could not save entry. Please check your inputs.", { type: "error" });

        return;
    }

    el("manual-entry-dialog").close();
    showToast(`Added ${formatHoursAndMinutes(saved.entry.durationSeconds)} entry.`, { type: "success" });
    renderDashboard();
}


/* ========================================
   POPOVERS, MENUS & ROW ACTIONS
======================================== */

function closePopoverMenus(exceptId = null) {
    ["workspace-menu", "notifications-menu", "profile-menu", "period-menu", "entries-filter-menu"].forEach((id) => {
        if (id === exceptId) {
            return;
        }

        const menu = el(id);

        if (menu) {
            menu.hidden = true;
        }
    });

    document.querySelectorAll("[aria-controls]").forEach((trigger) => {
        const targetId = trigger.getAttribute("aria-controls");

        if (targetId !== exceptId && targetId !== "app-sidebar") {
            trigger.setAttribute("aria-expanded", "false");
        }
    });

    closeRowMenu();
}


function togglePopover(triggerId, menuId) {
    const trigger = el(triggerId);
    const menu = el(menuId);
    const willOpen = menu.hidden;

    closePopoverMenus(willOpen ? menuId : null);
    menu.hidden = !willOpen;
    trigger.setAttribute("aria-expanded", String(willOpen));
}


function closeRowMenu() {
    const menu = el("entry-row-menu");

    if (!menu.hidden) {
        menu.hidden = true;
    }

    if (state.menuTrigger) {
        state.menuTrigger.setAttribute("aria-expanded", "false");
        state.menuTrigger = null;
    }
}


function openRowMenu(trigger, entryId) {
    closePopoverMenus();

    const menu = el("entry-row-menu");
    const rect = trigger.getBoundingClientRect();

    state.activeMenuEntryId = entryId;
    state.menuTrigger = trigger;
    menu.hidden = false;
    trigger.setAttribute("aria-expanded", "true");

    const menuWidth = menu.offsetWidth || 155;
    const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
    const top = Math.min(rect.bottom + 4, window.innerHeight - menu.offsetHeight - 8);

    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
}


function openViewEntryModal(entry) {
    const labels = resolveEntryLabels(entry);
    const dateKey = annotateEntryDates([entry], state.timeZone)[0].date;

    el("view-entry-details").innerHTML = `
        <div><dt>Entry ID</dt><dd>${escapeHtml(entry.id)}</dd></div>
        <div><dt>Project</dt><dd>${escapeHtml(labels.projectName)}</dd></div>
        <div><dt>Task</dt><dd>${escapeHtml(labels.taskTitle)}</dd></div>
        <div><dt>Date</dt><dd>${formatFullDate(dateKey)}</dd></div>
        <div><dt>Duration</dt><dd>${formatHoursAndMinutes(entry.durationSeconds)}</dd></div>
        <div><dt>Billable</dt><dd>${entry.isBillable ? "Billable" : "Non-billable"}</dd></div>
        <div><dt>Note</dt><dd>${escapeHtml(entry.note || "No note")}</dd></div>`;

    el("view-entry-dialog").showModal();
}


function openDeleteEntryModal(entry) {
    const labels = resolveEntryLabels(entry);

    state.pendingDeleteEntryId = entry.id;
    el("delete-entry-message").textContent = `Delete "${labels.taskTitle}" (${formatHoursAndMinutes(entry.durationSeconds)}) from ${labels.projectName}?`;
    el("delete-entry-dialog").showModal();
}


function setMobileNavOpen(isOpen) {
    const app = document.querySelector(".tf-app");
    const backdrop = el("sidebar-backdrop");
    const toggle = el("sidebar-toggle");

    app.classList.toggle("tf-app--nav-open", isOpen);
    backdrop.hidden = !isOpen;
    toggle.setAttribute("aria-expanded", String(isOpen));
}


/* ========================================
   EVENTS
======================================== */

function bindEvents() {
    el("sidebar-toggle").addEventListener("click", (event) => {
        event.stopPropagation();
        setMobileNavOpen(!document.querySelector(".tf-app").classList.contains("tf-app--nav-open"));
    });

    el("sidebar-close").addEventListener("click", () => setMobileNavOpen(false));
    el("sidebar-backdrop").addEventListener("click", () => setMobileNavOpen(false));

    el("workspace-menu-button").addEventListener("click", (event) => {
        event.stopPropagation();
        togglePopover("workspace-menu-button", "workspace-menu");
    });

    el("notifications-button").addEventListener("click", (event) => {
        event.stopPropagation();
        togglePopover("notifications-button", "notifications-menu");
    });

    el("profile-menu-button").addEventListener("click", (event) => {
        event.stopPropagation();
        togglePopover("profile-menu-button", "profile-menu");
    });

    el("period-toggle").addEventListener("click", (event) => {
        event.stopPropagation();
        togglePopover("period-toggle", "period-menu");
    });

    el("entries-filter-btn").addEventListener("click", (event) => {
        event.stopPropagation();
        togglePopover("entries-filter-btn", "entries-filter-menu");
    });

    el("workspace-list").addEventListener("click", (event) => {
        const btn = event.target.closest("[data-switch-workspace]");

        if (!btn) {
            return;
        }

        const wsId = btn.dataset.switchWorkspace;

        state.context = createDemoPreviewContext(wsId);
        state.filters = { projectId: "", billable: "all", search: "" };
        el("app-search-input").value = "";
        el("app-search-clear").hidden = true;
        loadWorkspaceCatalog(state.context.workspaceId);
        ensureDemoEntriesSeeded(state.context);
        syncShellIdentity();
        closePopoverMenus();
        renderDashboard();
        showToast(`Switched to ${state.context.workspaceName}.`);
    });

    el("sign-out-button").addEventListener("click", () => {
        if (state.isAuthenticated) {
            signOut();
            window.location.assign("../../auth/login.html");

            return;
        }

        closePopoverMenus();
        showToast("Demo preview mode: sign in from the Auth page to test real session sign-out.");
    });

    el("app-search").addEventListener("submit", (event) => event.preventDefault());
    el("app-search-input").addEventListener("input", (event) => {
        state.filters.search = event.target.value;
        el("app-search-clear").hidden = !event.target.value;
        renderDashboard();
    });

    el("app-search-clear").addEventListener("click", () => {
        el("app-search-input").value = "";
        el("app-search-clear").hidden = true;
        state.filters.search = "";
        renderDashboard();
    });

    el("period-prev").addEventListener("click", () => {
        state.periodMode = "week";
        state.weekOffset -= 1;
        renderDashboard();
    });

    el("period-next").addEventListener("click", () => {
        state.periodMode = "week";
        state.weekOffset += 1;
        renderDashboard();
    });

    el("period-menu").addEventListener("click", (event) => {
        const presetBtn = event.target.closest("[data-range-preset]");

        if (!presetBtn) {
            return;
        }

        const preset = presetBtn.dataset.rangePreset;
        const customForm = el("custom-range-form");

        if (preset === "custom") {
            customForm.hidden = false;

            const current = getActiveRange();

            if (!el("custom-from").value) {
                el("custom-from").value = current.from;
                el("custom-to").value = current.to;
            }

            return;
        }

        customForm.hidden = true;
        state.periodMode = "week";
        state.weekOffset = preset === "last-week" ? -1 : 0;
        closePopoverMenus();
        renderDashboard();
    });

    el("custom-range-cancel").addEventListener("click", () => {
        el("custom-range-form").hidden = true;
        el("custom-range-error").hidden = true;
    });

    el("custom-range-form").addEventListener("submit", (event) => {
        event.preventDefault();

        const from = el("custom-from").value;
        const to = el("custom-to").value;
        const errorEl = el("custom-range-error");

        if (!from || !to) {
            errorEl.textContent = "Choose both start and end dates.";
            errorEl.hidden = false;

            return;
        }

        if (to < from) {
            errorEl.textContent = "End date must be on or after start date.";
            errorEl.hidden = false;

            return;
        }

        errorEl.hidden = true;
        state.periodMode = "custom";
        state.customRange = { from, to };
        closePopoverMenus();
        renderDashboard();
    });

    el("dash-timer").addEventListener("click", (event) => {
        const actionBtn = event.target.closest("[data-timer-action]");

        if (actionBtn) {
            handleTimerAction(actionBtn.dataset.timerAction);
        }
    });

    el("dash-timer").addEventListener("change", (event) => {
        if (event.target.id === "idle-project-select") {
            state.idlePick = {
                projectId: event.target.value,
                taskId: "",
                error: ""
            };
            renderTimerBanner();
            el("idle-project-select")?.focus();

            return;
        }

        if (event.target.id === "idle-task-select") {
            state.idlePick.taskId = event.target.value;
            state.idlePick.error = "";
            renderTimerBanner();
            el("idle-task-select")?.focus();

            return;
        }

        if (event.target.id === "active-timer-project") {
            const newProjectId = event.target.value;
            const firstTask = state.tasks.find((task) => task.projectId === newProjectId) || null;

            updateTimerMeta(state.context.memberId, {
                projectId: newProjectId,
                taskId: firstTask ? firstTask.id : null
            });
            renderTimerBanner();
            showToast(`Updated active timer project to ${findProject(newProjectId)?.name || "selected project"}.`);
        }
    });

    el("add-time-btn").addEventListener("click", openManualEntryModal);
    el("zero-add-time").addEventListener("click", openManualEntryModal);
    el("zero-start-tracking").addEventListener("click", () => {
        const select = el("idle-project-select");

        if (select) {
            select.focus();
            select.scrollIntoView({ behavior: "smooth", block: "center" });
        }
    });

    el("zero-load-demo").addEventListener("click", () => {
        const res = loadDemoEntries(state.context);

        if (res.ok) {
            showToast(`Loaded ${res.created} demo entries.`, { type: "success" });
            renderDashboard();
        }
    });

    el("filter-project-select").addEventListener("change", (event) => {
        state.filters.projectId = event.target.value;
        renderDashboard();
    });

    el("filter-billable-select").addEventListener("change", (event) => {
        state.filters.billable = event.target.value;
        renderDashboard();
    });

    el("filter-reset-btn").addEventListener("click", () => {
        state.filters.projectId = "";
        state.filters.billable = "all";
        renderDashboard();
    });

    el("filter-close-btn").addEventListener("click", () => closePopoverMenus());

    el("recent-clear-filters").addEventListener("click", () => {
        state.filters = { projectId: "", billable: "all", search: "" };
        state.periodMode = "week";
        state.weekOffset = 0;
        el("app-search-input").value = "";
        el("app-search-clear").hidden = true;
        renderDashboard();
    });

    el("dash-recent-body").addEventListener("click", (event) => {
        const trigger = event.target.closest("[data-entry-menu]");

        if (!trigger) {
            return;
        }

        event.stopPropagation();
        openRowMenu(trigger, trigger.dataset.entryMenu);
    });

    el("entry-row-menu").addEventListener("click", (event) => {
        const item = event.target.closest("[data-row-action]");

        if (!item || !state.activeMenuEntryId) {
            return;
        }

        const entry = getTimeEntry(state.context.workspaceId, state.activeMenuEntryId);

        closeRowMenu();

        if (!entry) {
            return;
        }

        if (item.dataset.rowAction === "view") {
            openViewEntryModal(entry);
        } else if (item.dataset.rowAction === "delete") {
            openDeleteEntryModal(entry);
        }
    });

    el("manual-project").addEventListener("change", (event) => {
        populateManualTasks(event.target.value);
    });

    ["manual-start", "manual-end"].forEach((id) => {
        el(id).addEventListener("input", () => {
            state.manualMode = "range";
            updateManualPreview();
        });
    });

    el("manual-duration").addEventListener("input", () => {
        state.manualMode = el("manual-duration").value.trim() ? "duration" : "range";
        updateManualPreview();
    });

    el("manual-entry-form").addEventListener("submit", handleManualEntrySubmit);
    el("manual-close-btn").addEventListener("click", () => el("manual-entry-dialog").close());
    el("manual-cancel-btn").addEventListener("click", () => el("manual-entry-dialog").close());

    el("stop-review-form").addEventListener("submit", handleReviewSave);
    el("review-keep-btn").addEventListener("click", handleReviewKeepTracking);
    el("review-close-btn").addEventListener("click", handleReviewKeepTracking);
    el("review-discard-btn").addEventListener("click", handleReviewDiscard);
    el("stop-review-dialog").addEventListener("cancel", (event) => {
        event.preventDefault();
        handleReviewKeepTracking();
    });

    el("view-entry-close").addEventListener("click", () => el("view-entry-dialog").close());
    el("view-entry-done").addEventListener("click", () => el("view-entry-dialog").close());

    el("delete-entry-cancel").addEventListener("click", () => el("delete-entry-dialog").close());
    el("delete-entry-confirm").addEventListener("click", () => {
        if (state.pendingDeleteEntryId) {
            deleteTimeEntry(state.context.workspaceId, state.pendingDeleteEntryId);
            state.pendingDeleteEntryId = null;
            el("delete-entry-dialog").close();
            showToast("Time entry deleted.");
            renderDashboard();
        }
    });

    el("dash-retry-btn").addEventListener("click", () => {
        el("dash-error").hidden = true;
        renderDashboard();
    });

    document.addEventListener("click", (event) => {
        if (!event.target.closest(".tf-menu") && !event.target.closest(".tf-workspace-menu")) {
            closePopoverMenus();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closePopoverMenus();
            setMobileNavOpen(false);
        }
    });

    subscribeToTimer(state.context.memberId, renderTimerBanner);
    window.addEventListener(TIME_ENTRIES_CHANGE_EVENT, renderDashboard);
    window.addEventListener("storage", renderDashboard);
    document.addEventListener("visibilitychange", tickTimerClock);
    window.addEventListener("pageshow", tickTimerClock);

    state.tickIntervalId = window.setInterval(tickTimerClock, 1000);
    window.addEventListener("pagehide", () => window.clearInterval(state.tickIntervalId));
}


/* ========================================
   BOOT
======================================== */

function init() {
    const context = resolveInitialContext();

    if (!context) {
        return;
    }

    state.context = context;
    state.timeZone = resolveTimeZone(context.preferences);

    if (!context.workspaceId) {
        syncShellIdentity();
        el("dash-content").hidden = true;
        el("dash-actions").hidden = true;
        el("dash-no-workspace").hidden = false;

        return;
    }

    loadWorkspaceCatalog(context.workspaceId);
    syncShellIdentity();
    bindEvents();

    const params = new URLSearchParams(window.location.search);
    const forcedState = params.get("state");

    if (forcedState === "loading") {
        el("dash-content").hidden = true;
        el("dash-loading").hidden = false;

        return;
    }

    if (forcedState === "error") {
        el("dash-content").hidden = true;
        el("dash-error").hidden = false;

        return;
    }

    if (forcedState === "empty") {
        clearMemberEntries(state.context);
    } else {
        ensureDemoEntriesSeeded(state.context);
    }

    el("dash-loading").hidden = false;
    el("dash-content").hidden = true;

    window.setTimeout(() => {
        el("dash-loading").hidden = true;
        el("dash-content").hidden = false;
        renderDashboard();

        const activeTimer = getTimer(state.context.memberId);

        if (activeTimer.status === "review") {
            openStopReviewModal();
        }
    }, INITIAL_LOAD_MS);
}


init();
