/**
 * TaskFlow — page script (11-task-activity).
 */

import { isApiMode } from "../../api/client.js";

/* API mode: the task and its history come from GET /tasks/{id}/activity (services/api/tasks-activity-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/tasks-activity-live.js") : null;
const LIVE = liveApi ? ((await liveApi.loadActivityState().catch((error) => ({ error }))) ?? { error: null }) : null;

if (LIVE && !LIVE.tasks) {
    const box = document.createElement("div");

    box.setAttribute("role", "alert");
    box.style.cssText = "margin:24px;padding:16px 20px;border:1px solid #e5d5d5;border-radius:12px;background:#fff7f7;color:#7a2e2e";
    box.textContent = LIVE.error?.message || "No task selected. Open a task from All Tasks or My Tasks.";
    (document.querySelector("main") || document.body).replaceChildren(box);
    throw new Error("activity: nothing to show");
}

const STORAGE_KEY = "taskflow_demo_activity_v1";

const ACTORS = {
    "alaa-salem": { name: "Alaa Salem", initials: "AS", color: "#2D6A4F" },
    "mostafa-r": { name: "Mostafa R.", initials: "MR", color: "#123B31" },
    "maya-khan": { name: "Maya Khan", initials: "MK", color: "#334155" },
    "rami-khoury": { name: "Rami Khoury", initials: "RK", color: "#C96F4A" }
};

const DEFAULT_STATE = {
    activeTaskId: "task-128",
    tasks: {
        "task-128": {
            id: "task-128",
            key: "TASK-128",
            title: "Finalize homepage design",
            projectName: "Restaurant Website",
            status: "In Review",
            priority: "High",
            dueDate: "Nov 23, 2026",
            startDate: "Nov 16, 2026",
            assigneeIds: ["alaa-salem", "maya-khan"]
        },
        "task-129": {
            id: "task-129",
            key: "TASK-129",
            title: "Mobile menu accessibility polish",
            projectName: "Restaurant Website",
            status: "In Progress",
            priority: "Medium",
            dueDate: "Nov 26, 2026",
            startDate: "Nov 19, 2026",
            assigneeIds: ["mostafa-r", "alaa-salem"]
        }
    },
    events: [
        {
            id: "evt-101",
            taskId: "task-128",
            type: "status_changed",
            actorId: "alaa-salem",
            dateKey: "nov-22",
            dateLabel: "Nov 22, 2026",
            timeLabel: "Nov 22, 2026 at 2:14 PM",
            actionLabel: "Status changed:",
            summary: "",
            before: "In Progress",
            after: "In Review",
            diffStyle: "review"
        },
        {
            id: "evt-102",
            taskId: "task-128",
            type: "comment_added",
            actorId: "mostafa-r",
            dateKey: "nov-22",
            dateLabel: "Nov 22, 2026",
            timeLabel: "Nov 22, 2026 at 9:36 AM",
            actionLabel: "Comment added:",
            summary: "\"Updated the hero section based on the latest feedback.\"",
            before: "No comment",
            after: "Updated the hero section based on the latest feedback.",
            diffStyle: "none"
        },
        {
            id: "evt-103",
            taskId: "task-128",
            type: "checklist_completed",
            actorId: "alaa-salem",
            dateKey: "nov-22",
            dateLabel: "Nov 22, 2026",
            timeLabel: "Nov 22, 2026 at 9:11 AM",
            actionLabel: "Checklist item completed:",
            summary: "Confirm mobile section stacking",
            before: "Pending",
            after: "Completed",
            diffStyle: "none"
        },
        {
            id: "evt-104",
            taskId: "task-128",
            type: "assignees_updated",
            actorId: "alaa-salem",
            dateKey: "nov-21",
            dateLabel: "Nov 21, 2026",
            timeLabel: "Nov 21, 2026 at 4:27 PM",
            actionLabel: "Assignees updated:",
            summary: "Maya Khan added",
            before: "Alaa Salem",
            after: "Alaa Salem, Maya Khan",
            diffStyle: "none"
        },
        {
            id: "evt-105",
            taskId: "task-128",
            type: "attachment_uploaded",
            actorId: "rami-khoury",
            dateKey: "nov-21",
            dateLabel: "Nov 21, 2026",
            timeLabel: "Nov 21, 2026 at 11:08 AM",
            actionLabel: "Attachment uploaded:",
            summary: "homepage-v2.png",
            before: "homepage-v1.png",
            after: "homepage-v2.png",
            diffStyle: "none"
        },
        {
            id: "evt-106",
            taskId: "task-128",
            type: "priority_changed",
            actorId: "maya-khan",
            dateKey: "nov-21",
            dateLabel: "Nov 21, 2026",
            timeLabel: "Nov 21, 2026 at 10:24 AM",
            actionLabel: "Priority changed:",
            summary: "",
            before: "Medium",
            after: "High",
            diffStyle: "review"
        },
        {
            id: "evt-107",
            taskId: "task-128",
            type: "task_created",
            actorId: "alaa-salem",
            dateKey: "nov-20",
            dateLabel: "Nov 20, 2026",
            timeLabel: "Nov 20, 2026 at 3:16 PM",
            actionLabel: "Task created",
            summary: "",
            before: "None",
            after: "TASK-128 created in Backlog",
            diffStyle: "none"
        },
        {
            id: "evt-201",
            taskId: "task-129",
            type: "status_changed",
            actorId: "mostafa-r",
            dateKey: "nov-22",
            dateLabel: "Nov 22, 2026",
            timeLabel: "Nov 22, 2026 at 1:05 PM",
            actionLabel: "Status changed:",
            summary: "",
            before: "Todo",
            after: "In Progress",
            diffStyle: "green"
        }
    ]
};

function loadState() {
    if (LIVE) {
        for (const key of Object.keys(ACTORS)) {
            delete ACTORS[key];
        }
        Object.assign(ACTORS, LIVE.actors);
        return { activeTaskId: LIVE.activeTaskId, tasks: LIVE.tasks, events: LIVE.events };
    }
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return structuredClone(DEFAULT_STATE);
        }
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.tasks || !Array.isArray(parsed.events)) {
            return structuredClone(DEFAULT_STATE);
        }
        return parsed;
    } catch (_err) {
        return structuredClone(DEFAULT_STATE);
    }
}

function saveState(nextState) {
    if (LIVE) {
        return;
    }
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (_err) {
        // Ignore storage quota issues in restricted modes
    }
}

let appState = loadState();
let lastFocusedElement = null;

const filters = {
    eventType: "all",
    actor: "all",
    dateRange: "last-30-days",
    search: ""
};

function showToast(message) {
    const toast = document.getElementById("tfToast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(showToast._timer);
    showToast._timer = window.setTimeout(() => {
        toast.classList.remove("is-visible");
    }, 2600);
}

function renderEventIcon(type) {
    const icons = {
        status_changed: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke-dasharray="14 6" /></svg>`,
        comment_added: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 14a2 2 0 0 1-2 2H7l-4 4V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>`,
        checklist_completed: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 12.5l2.2 2.2 4.8-5" /></svg>`,
        assignees_updated: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>`,
        attachment_uploaded: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>`,
        priority_changed: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" /></svg>`,
        task_created: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8.5v7M8.5 12h7" /></svg>`
    };
    return icons[type] || icons.status_changed;
}

function getFilteredEvents() {
    return appState.events.filter((ev) => {
        if (ev.taskId !== appState.activeTaskId) {
            return false;
        }
        if (filters.eventType !== "all" && ev.type !== filters.eventType) {
            return false;
        }
        if (filters.actor !== "all" && ev.actorId !== filters.actor) {
            return false;
        }
        if (filters.dateRange !== "last-30-days" && ev.dateKey !== filters.dateRange) {
            return false;
        }
        if (filters.search.trim()) {
            const q = filters.search.trim().toLowerCase();
            const actorName = (ACTORS[ev.actorId]?.name || "").toLowerCase();
            const haystack = `${ev.actionLabel} ${ev.summary} ${ev.before} ${ev.after} ${actorName}`.toLowerCase();
            if (!haystack.includes(q)) {
                return false;
            }
        }
        return true;
    });
}

function renderTaskHeaderAndSummary() {
    const task = appState.tasks[appState.activeTaskId] || appState.tasks["task-128"];
    const taskEvents = appState.events.filter((ev) => ev.taskId === task.id);
    const uniqueActors = new Set(taskEvents.map((ev) => ev.actorId));
    const uniqueDates = new Set(taskEvents.map((ev) => ev.dateKey));

    document.getElementById("pageSubtitle").textContent = `A chronological history of changes to ${task.title}.`;
    document.getElementById("crumbTaskKey").textContent = task.key;
    document.getElementById("stripTaskKey").textContent = task.key;
    document.getElementById("stripTaskTitle").textContent = task.title;
    document.getElementById("stripStatusText").textContent = task.status;
    document.getElementById("stripPriorityText").textContent = task.priority;
    document.getElementById("stripDueText").textContent = `Due ${task.dueDate}`;

    document.getElementById("summaryProject").textContent = task.projectName;
    if (LIVE) {
        document.getElementById("crumbProject").textContent = task.projectName;
    }
    document.getElementById("summaryStatusText").textContent = task.status;
    document.getElementById("summaryPriorityPill").textContent = task.priority;
    document.getElementById("summaryStartDate").textContent = task.startDate;
    document.getElementById("summaryDueDate").textContent = task.dueDate;

    const stackEl = document.getElementById("summaryAssigneesStack");
    stackEl.textContent = "";
    task.assigneeIds.forEach((id) => {
        const actor = ACTORS[id];
        if (!actor) return;
        const badge = document.createElement("span");
        badge.className = "tf-stack-badge";
        badge.style.backgroundColor = actor.color;
        badge.title = actor.name;
        badge.textContent = actor.initials;
        stackEl.appendChild(badge);
    });

    document.getElementById("metricEventsCount").textContent = String(taskEvents.length);
    document.getElementById("metricContributorsCount").textContent = String(uniqueActors.size);
    document.getElementById("metricDaysCount").textContent = String(uniqueDates.size);
}

function renderTimeline() {
    const container = document.getElementById("timelineContainer");
    const matched = getFilteredEvents();
    container.textContent = "";

    if (matched.length === 0) {
        const empty = document.createElement("div");
        empty.className = "tf-empty-state";

        const title = document.createElement("h3");
        title.className = "tf-empty-title";
        title.textContent = "No matching activity events";

        const desc = document.createElement("p");
        desc.className = "tf-empty-desc";
        desc.textContent = LIVE ? "Try clearing your active filters. New activity appears here as the task changes." : "Try clearing your active filters or recording a local demo event for this task.";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tf-btn-secondary";
        btn.textContent = "Reset Filters";
        btn.addEventListener("click", resetAllFilters);

        empty.append(title, desc, btn);
        container.appendChild(empty);
        return;
    }

    const grouped = new Map();
    matched.forEach((ev) => {
        if (!grouped.has(ev.dateKey)) {
            grouped.set(ev.dateKey, { label: ev.dateLabel, items: [] });
        }
        grouped.get(ev.dateKey).items.push(ev);
    });

    grouped.forEach((group) => {
        const section = document.createElement("div");
        section.className = "tf-date-group";

        const heading = document.createElement("h3");
        heading.className = "tf-date-heading";
        heading.textContent = group.label;

        const list = document.createElement("div");
        list.className = "tf-event-list";

        group.items.forEach((ev) => {
            const actor = ACTORS[ev.actorId] || { name: "Member", initials: "MB", color: "#475569" };
            const row = document.createElement("div");
            row.className = "tf-event-row";
            row.tabIndex = 0;
            row.setAttribute("role", "button");
            row.setAttribute("aria-label", `${ev.actionLabel} ${ev.summary} by ${actor.name}`);

            const rail = document.createElement("div");
            rail.className = "tf-rail-cell";
            rail.innerHTML = `<span class="tf-rail-dot"></span><span class="tf-rail-line"></span>`;

            const iconBox = document.createElement("div");
            iconBox.className = "tf-event-icon-box";
            if (ev.type === "checklist_completed") {
                iconBox.classList.add("is-completed");
            } else if (ev.type === "priority_changed") {
                iconBox.classList.add("is-priority");
            }
            iconBox.innerHTML = renderEventIcon(ev.type);

            const body = document.createElement("div");
            body.className = "tf-event-body";

            const mainLine = document.createElement("div");
            mainLine.className = "tf-event-main-line";

            const actionSpan = document.createElement("span");
            actionSpan.className = "tf-event-action";
            actionSpan.textContent = ev.actionLabel;
            mainLine.appendChild(actionSpan);

            if (ev.summary) {
                const summarySpan = document.createElement("span");
                summarySpan.className = "tf-event-summary";
                summarySpan.textContent = ev.summary;
                mainLine.appendChild(summarySpan);
            }

            if (ev.diffStyle === "review" || ev.diffStyle === "green") {
                const fromBadge = document.createElement("span");
                fromBadge.className = "tf-diff-badge tf-diff-from";
                fromBadge.textContent = ev.before;

                const arrow = document.createElement("span");
                arrow.className = "tf-diff-arrow";
                arrow.textContent = "→";

                const toBadge = document.createElement("span");
                toBadge.className = `tf-diff-badge ${ev.diffStyle === "green" ? "tf-diff-to-green" : "tf-diff-to-review"}`;
                toBadge.textContent = ev.after;

                mainLine.append(fromBadge, arrow, toBadge);
            }

            const meta = document.createElement("div");
            meta.className = "tf-event-meta";

            const miniAvatar = document.createElement("span");
            miniAvatar.className = "tf-mini-avatar";
            miniAvatar.style.backgroundColor = actor.color;
            miniAvatar.textContent = actor.initials;

            const actorSpan = document.createElement("span");
            actorSpan.className = "tf-actor-name";
            actorSpan.textContent = actor.name;

            const dot = document.createElement("span");
            dot.textContent = "•";

            const timeSpan = document.createElement("span");
            timeSpan.textContent = ev.timeLabel;

            meta.append(miniAvatar, actorSpan, dot, timeSpan);
            body.append(mainLine, meta);
            row.append(rail, iconBox, body);

            const openHandler = () => openEventDetailsModal(ev, actor);
            row.addEventListener("click", openHandler);
            row.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openHandler();
                }
            });

            list.appendChild(row);
        });

        section.append(heading, list);
        container.appendChild(section);
    });
}

function openModal(modalId) {
    lastFocusedElement = document.activeElement;
    const modal = document.getElementById(modalId);
    modal.classList.add("is-open");
    const firstFocusable = modal.querySelector("button, input, select");
    if (firstFocusable) {
        firstFocusable.focus();
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.classList.remove("is-open");
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
        lastFocusedElement.focus();
    }
}

function openEventDetailsModal(ev, actor) {
    const body = document.getElementById("detailModalBody");
    body.textContent = "";

    const metaLine = document.createElement("p");
    metaLine.style.margin = "0";
    metaLine.style.fontSize = "13px";
    metaLine.style.color = "#64748B";
    metaLine.textContent = `Event ID: ${ev.id} • Actor: ${actor.name} • ${ev.timeLabel}`;

    const heading = document.createElement("div");
    heading.style.fontWeight = "700";
    heading.style.fontSize = "14px";
    heading.textContent = `${ev.actionLabel} ${ev.summary || ""}`.trim();

    const grid = document.createElement("div");
    grid.className = "tf-diff-compare";

    const beforeBox = document.createElement("div");
    beforeBox.className = "tf-diff-box";
    beforeBox.innerHTML = `<div class="tf-diff-box-label">Before</div>`;
    const beforeVal = document.createElement("div");
    beforeVal.className = "tf-diff-box-val";
    beforeVal.textContent = ev.before;
    beforeBox.appendChild(beforeVal);

    const afterBox = document.createElement("div");
    afterBox.className = "tf-diff-box";
    afterBox.innerHTML = `<div class="tf-diff-box-label">After</div>`;
    const afterVal = document.createElement("div");
    afterVal.className = "tf-diff-box-val";
    afterVal.textContent = ev.after;
    afterBox.appendChild(afterVal);

    grid.append(beforeBox, afterBox);
    body.append(metaLine, heading, grid);
    openModal("eventDetailModal");
}

function resetAllFilters() {
    filters.eventType = "all";
    filters.actor = "all";
    filters.dateRange = "last-30-days";
    filters.search = "";

    document.getElementById("eventTypeFilter").value = "all";
    document.getElementById("actorFilter").value = "all";
    document.getElementById("dateRangeFilter").value = "last-30-days";
    const legacySearch = document.getElementById("globalSearchInput"); if (legacySearch) { legacySearch.value = ""; }

    renderTimeline();
    showToast("Filters reset");
}

function bindEvents() {
    document.getElementById("eventTypeFilter").addEventListener("change", (e) => {
        filters.eventType = e.target.value;
        renderTimeline();
    });

    document.getElementById("actorFilter").addEventListener("change", (e) => {
        filters.actor = e.target.value;
        renderTimeline();
    });

    document.getElementById("dateRangeFilter").addEventListener("change", (e) => {
        filters.dateRange = e.target.value;
        renderTimeline();
    });

    document.getElementById("globalSearchInput")?.addEventListener("input", (e) => {
        filters.search = e.target.value;
        renderTimeline();
    });

    document.getElementById("resetFiltersBtn").addEventListener("click", resetAllFilters);

    document.getElementById("taskSwitcherSelect").addEventListener("change", (e) => {
        if (LIVE) {
            location.assign(`activity.html?task=${encodeURIComponent(e.target.value)}`);
            return;
        }
        appState.activeTaskId = e.target.value;
        saveState(appState);
        renderTaskHeaderAndSummary();
        renderTimeline();
        showToast(`Switched to ${appState.tasks[appState.activeTaskId].key}`);
    });

    document.getElementById("openTaskDetailsBtn").addEventListener("click", () => {
        const task = appState.tasks[appState.activeTaskId];
        if (LIVE) location.assign(`details.html?task=${encodeURIComponent(task.id)}`);
        else if (task.key === "TASK-128") location.assign("details.html");
        else showToast("A full details page is available for TASK-128.");
    });

    document.getElementById("crumbTaskKey")?.addEventListener("click", () => {
        const task = appState.tasks[appState.activeTaskId];
        showToast(`Related entry: ${task.key} — ${task.title}`);
    });

    document.getElementById("logDemoEventBtn").addEventListener("click", () => {
        const input = document.getElementById("newEventValue");
        const err = document.getElementById("newEventValueError");
        input.value = "";
        input.setAttribute("aria-invalid", "false");
        err.classList.remove("is-visible");
        openModal("recordEventModal");
    });

    document.getElementById("closeDetailModalBtn").addEventListener("click", () => closeModal("eventDetailModal"));
    document.getElementById("modalDoneBtn").addEventListener("click", () => closeModal("eventDetailModal"));
    document.getElementById("modalGoToTaskBtn").addEventListener("click", () => {
        const task = appState.tasks[appState.activeTaskId];
        closeModal("eventDetailModal");
        if (LIVE) location.assign(`details.html?task=${encodeURIComponent(task.id)}`);
        else if (task.key === "TASK-128") location.assign("details.html");
        else showToast("A full details page is available for TASK-128.");
    });

    document.getElementById("closeRecordModalBtn").addEventListener("click", () => closeModal("recordEventModal"));
    document.getElementById("cancelRecordBtn").addEventListener("click", () => closeModal("recordEventModal"));

    document.getElementById("recordEventForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const typeSelect = document.getElementById("newEventType");
        const valueInput = document.getElementById("newEventValue");
        const errorSpan = document.getElementById("newEventValueError");
        const rawVal = valueInput.value.trim();

        if (!rawVal) {
            valueInput.setAttribute("aria-invalid", "true");
            errorSpan.classList.add("is-visible");
            valueInput.focus();
            return;
        }

        valueInput.setAttribute("aria-invalid", "false");
        errorSpan.classList.remove("is-visible");

        const task = appState.tasks[appState.activeTaskId];
        const chosenType = typeSelect.value;
        let actionLabel = "Status changed:";
        let beforeVal = task.status;
        let summaryText = "";
        let diffStyle = "review";

        if (chosenType === "status_changed") {
            actionLabel = "Status changed:";
            beforeVal = task.status;
            task.status = rawVal;
            diffStyle = "review";
        } else if (chosenType === "comment_added") {
            actionLabel = "Comment added:";
            summaryText = `"${rawVal}"`;
            beforeVal = "Previous comment";
            diffStyle = "none";
        } else if (chosenType === "checklist_completed") {
            actionLabel = "Checklist item completed:";
            summaryText = rawVal;
            beforeVal = "Incomplete";
            diffStyle = "none";
        } else if (chosenType === "priority_changed") {
            actionLabel = "Priority changed:";
            beforeVal = task.priority;
            task.priority = rawVal;
            diffStyle = "review";
        }

        const newEvent = {
            id: `evt-${Date.now()}`,
            taskId: task.id,
            type: chosenType,
            actorId: "mostafa-r",
            dateKey: "nov-22",
            dateLabel: "Nov 22, 2026",
            timeLabel: "Nov 22, 2026 at 4:45 PM (Local Demo)",
            actionLabel,
            summary: summaryText,
            before: beforeVal,
            after: rawVal,
            diffStyle
        };

        appState.events.unshift(newEvent);
        saveState(appState);
        renderTaskHeaderAndSummary();
        renderTimeline();
        closeModal("recordEventModal");
        showToast("Recorded in local demo state");
    });

    document.querySelectorAll(".tf-nav-item, .tf-breadcrumbs a[data-route]").forEach((el) => {
        el.addEventListener("click", (e) => {
            e.preventDefault();
            const route = el.getAttribute("data-route");
            if (LIVE) {
                const task = appState.tasks[appState.activeTaskId];
                const target = { overview: "../dashboard/index.html", projects: "../projects/index.html", tasks: "index.html", "project-detail": `../projects/overview.html?project=${encodeURIComponent(task.projectId)}` }[route];
                if (target) {
                    location.assign(target);
                    return;
                }
            }
            if (route === "tasks") {
                showToast("Viewing Task Activity inside Tasks module");
            } else {
                showToast(`Route "${route}" preview (Demo shell)`);
            }
            document.getElementById("tfSidebar").classList.remove("is-open");
        });
    });

    document.getElementById("mobileMenuBtn")?.addEventListener("click", (e) => {
        const sidebar = document.getElementById("tfSidebar");
        const isOpen = sidebar.classList.toggle("is-open");
        e.currentTarget.setAttribute("aria-expanded", String(isOpen));
    });

    document.getElementById("workspaceSwitcher")?.addEventListener("click", () => {
        showToast("Workspace: My Creative Studio (Freelancer)");
    });

    document.getElementById("notificationsBtn")?.addEventListener("click", () => {
        showToast("All local demo notifications are up to date");
    });

    document.getElementById("userMenuBtn")?.addEventListener("click", () => {
        showToast("Signed in as Mostafa R. (Demo session)");
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeModal("eventDetailModal");
            closeModal("recordEventModal");
        }
    });
}

function prepareLiveControls() {
    const option = (value, label) => Object.assign(document.createElement("option"), { value, textContent: label });
    const switcher = document.getElementById("taskSwitcherSelect");

    switcher.replaceChildren(...Object.values(appState.tasks).map((task) => option(task.id, `${task.key} \u2014 ${task.title}`)));
    document.getElementById("actorFilter").replaceChildren(option("all", "All Members"), ...Object.entries(ACTORS).map(([id, actor]) => option(id, actor.name)));

    const days = [...new Map(appState.events.map((ev) => [ev.dateKey, ev.dateLabel])).entries()];

    document.getElementById("dateRangeFilter").replaceChildren(option("last-30-days", "All time"), ...days.map(([key, label]) => option(key, label)));
    /* History is written by the server; nothing here can add events by hand. */
    document.getElementById("logDemoEventBtn").hidden = true;
}

if (LIVE) {
    prepareLiveControls();
}
document.getElementById("taskSwitcherSelect").value = appState.activeTaskId;
bindEvents();
renderTaskHeaderAndSummary();
renderTimeline();
