/**
 * TaskFlow — page script (08-task-checklists).
 */

import { isApiMode } from "../../api/client.js";

/* API mode: the task and its checklist come from the backend (services/api/tasks-checklists-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/tasks-checklists-live.js") : null;
const LIVE = liveApi ? ((await liveApi.loadChecklistState().catch((error) => ({ error }))) ?? { error: null }) : null;

const STORAGE_KEY = "taskflow.alaa.tasks.v1";
const SCHEMA_VERSION = 1;
const MAX_CHECKLIST_TITLE_LENGTH = 140;

function createSeedState() {
    return {
        schemaVersion: SCHEMA_VERSION,
        activeTaskId: "TASK-128",
        currentUser: { id: "usr-alaa", name: "Alaa Salem", initials: "MR" },
        workspace: { id: "ws-creative", name: "My Creative Studio", badge: "Freelancer" },
        projects: {
            "proj-restaurant": { id: "proj-restaurant", name: "Restaurant Website" }
        },
        members: {
            "usr-alaa": { id: "usr-alaa", name: "Alaa Salem", initials: "AS" },
            "usr-maya": { id: "usr-maya", name: "Maya Khan", initials: "MK" }
        },
        tasks: {
            "TASK-128": {
                id: "TASK-128",
                projectId: "proj-restaurant",
                title: "Finalize homepage design",
                status: "In Review",
                priority: "High",
                dueDate: "Nov 23, 2026",
                assigneeIds: ["usr-alaa", "usr-maya"],
                checklistIds: ["chk-1", "chk-2", "chk-3", "chk-4", "chk-5"]
            }
        },
        checklistItems: {
            "chk-1": { id: "chk-1", taskId: "TASK-128", title: "Review desktop hero spacing", isCompleted: true, order: 0, displayDate: "Nov 20, 2026" },
            "chk-2": { id: "chk-2", taskId: "TASK-128", title: "Finalize CTA hierarchy", isCompleted: true, order: 1, displayDate: "Nov 21, 2026" },
            "chk-3": { id: "chk-3", taskId: "TASK-128", title: "Confirm mobile section stacking", isCompleted: true, order: 2, displayDate: "Nov 22, 2026" },
            "chk-4": { id: "chk-4", taskId: "TASK-128", title: "Check image compression", isCompleted: false, order: 3, displayDate: "" },
            "chk-5": { id: "chk-5", taskId: "TASK-128", title: "Sign off with team lead", isCompleted: false, order: 4, displayDate: "" }
        },
        activities: [
            { id: "act-1", taskId: "TASK-128", timestampLabel: "Nov 22, 2026\n10:24 AM", summary: "Completed \"Confirm mobile section stacking\"", actor: "by Alaa Salem" },
            { id: "act-2", taskId: "TASK-128", timestampLabel: "Nov 21, 2026\n03:17 PM", summary: "Completed \"Finalize CTA hierarchy\"", actor: "by Maya Khan" },
            { id: "act-3", taskId: "TASK-128", timestampLabel: "Nov 20, 2026\n11:08 AM", summary: "Completed \"Review desktop hero spacing\"", actor: "by Alaa Salem" }
        ]
    };
}

function loadState() {
    if (LIVE) {
        return LIVE;
    }
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return createSeedState();
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !parsed.tasks || !parsed.checklistItems) {
            return createSeedState();
        }
        return parsed;
    } catch (_err) {
        return createSeedState();
    }
}

if (LIVE && !LIVE.tasks) {
    const box = document.createElement("div");

    box.setAttribute("role", "alert");
    box.style.cssText = "margin:24px;padding:16px 20px;border:1px solid #e5d5d5;border-radius:12px;background:#fff7f7;color:#7a2e2e";
    box.textContent = LIVE.error?.message || "No task selected. Open a task from All Tasks or My Tasks.";
    (document.querySelector("main") || document.body).replaceChildren(box);
    throw new Error("checklists: nothing to show");
}

let state = loadState();

let sync = null;

function persistState() {
    if (sync) {
        sync.push(state);
        return;
    }
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, schemaVersion: SCHEMA_VERSION }));
    } catch (_err) {
        // Ignore storage quota errors in restricted browser contexts
    }
}

function validateTitle(rawTitle) {
    const trimmed = typeof rawTitle === "string" ? rawTitle.trim() : "";
    if (!trimmed) {
        return { ok: false, value: "", error: "Checklist item text is required." };
    }
    if (trimmed.length > MAX_CHECKLIST_TITLE_LENGTH) {
        return { ok: false, value: trimmed, error: `Maximum ${MAX_CHECKLIST_TITLE_LENGTH} characters allowed.` };
    }
    return { ok: true, value: trimmed, error: "" };
}

function getTask() {
    const params = new URLSearchParams(window.location.search);
    const id = LIVE ? state.activeTaskId : (params.get("taskId") || state.activeTaskId);
    return state.tasks[id] || state.tasks[state.activeTaskId];
}

function getItems(taskId) {
    return Object.values(state.checklistItems)
        .filter((item) => item.taskId === taskId)
        .sort((a, b) => a.order - b.order);
}

function reindex(taskId) {
    getItems(taskId).forEach((item, idx) => {
        item.order = idx;
    });
}

function logActivity(taskId, summary) {
    if (LIVE) {
        return;
    }
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    const timeStr = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    state.activities.unshift({
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        taskId,
        timestampLabel: `${dateStr}\n${timeStr}`,
        summary,
        actor: `by ${state.currentUser.name}`
    });
    state.activities = state.activities.slice(0, 15);
}

const ui = {
    completedExpanded: true,
    remainingExpanded: true,
    searchQuery: "",
    pendingDeleteId: null,
    editingItemId: null,
    draggedItemId: null,
    submitting: false
};

const refs = {
    sidebar: document.querySelector("[data-app-sidebar]"),
    backdrop: document.querySelector("[data-sidebar-backdrop]"),
    mobileMenuBtn: document.querySelector("[data-mobile-menu-btn]"),
    searchInput: document.querySelector("[data-global-search]"),
    breadcrumbTaskId: document.querySelector("[data-breadcrumb-task-id]"),
    breadcrumbProject: document.querySelector("[data-breadcrumb-project]"),
    pageSubtitle: document.querySelector("[data-page-subtitle]"),
    summaryTaskId: document.querySelector("[data-summary-task-id]"),
    summaryTaskTitle: document.querySelector("[data-summary-task-title]"),
    summaryStatus: document.querySelector("[data-summary-status]"),
    summaryProject: document.querySelector("[data-summary-project]"),
    summaryPriority: document.querySelector("[data-summary-priority]"),
    summaryDueDate: document.querySelector("[data-summary-due-date]"),
    progressFill: document.querySelector("[data-progress-fill]"),
    progressLabel: document.querySelector("[data-progress-label]"),
    completedGroup: document.querySelector("[data-completed-group]"),
    remainingGroup: document.querySelector("[data-remaining-group]"),
    completedToggle: document.querySelector("[data-toggle-completed]"),
    remainingToggle: document.querySelector("[data-toggle-remaining]"),
    completedCount: document.querySelector("[data-completed-count]"),
    remainingCount: document.querySelector("[data-remaining-count]"),
    completedList: document.querySelector("[data-completed-list]"),
    remainingList: document.querySelector("[data-remaining-list]"),
    emptyState: document.querySelector("[data-empty-state]"),
    emptyAddBtn: document.querySelector("[data-empty-add-btn]"),
    quickAddForm: document.querySelector("[data-quick-add-form]"),
    quickAddInput: document.querySelector("[data-quick-add-input]"),
    quickAddError: document.querySelector("[data-quick-add-error]"),
    activityList: document.querySelector("[data-activity-list]"),
    donutPercent: document.querySelector("[data-donut-percent]"),
    donutRing: document.querySelector("[data-donut-ring]"),
    statCompleted: document.querySelector("[data-stat-completed]"),
    statRemaining: document.querySelector("[data-stat-remaining]"),
    statTotal: document.querySelector("[data-stat-total]"),
    infoStatus: document.querySelector("[data-info-status]"),
    infoAssignees: document.querySelector("[data-info-assignees]"),
    infoDueDate: document.querySelector("[data-info-due-date]"),
    infoProject: document.querySelector("[data-info-project]"),
    deleteDialog: document.querySelector("[data-delete-dialog]"),
    deleteItemTitle: document.querySelector("[data-delete-item-title]"),
    cancelDeleteBtn: document.querySelector("[data-cancel-delete-btn]"),
    confirmDeleteBtn: document.querySelector("[data-confirm-delete-btn]"),
    editDialog: document.querySelector("[data-edit-dialog]"),
    editForm: document.querySelector("[data-edit-form]"),
    editInput: document.querySelector("[data-edit-input]"),
    editError: document.querySelector("[data-edit-error]"),
    cancelEditBtn: document.querySelector("[data-cancel-edit-btn]")
};

function createRowElement(item, task) {
    const li = document.createElement("li");
    li.className = "checklist-item-row";
    li.draggable = true;

    const main = document.createElement("div");
    main.className = "checklist-item-main";

    const grip = document.createElement("span");
    grip.className = "drag-grip-handle";
    grip.setAttribute("aria-hidden", "true");
    grip.innerHTML = `<svg width="12" height="14" viewBox="0 0 12 14" fill="currentColor"><circle cx="3.5" cy="2.5" r="1.25"/><circle cx="8.5" cy="2.5" r="1.25"/><circle cx="3.5" cy="7" r="1.25"/><circle cx="8.5" cy="7" r="1.25"/><circle cx="3.5" cy="11.5" r="1.25"/><circle cx="8.5" cy="11.5" r="1.25"/></svg>`;

    const checkboxId = `chk-${item.id}`;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = checkboxId;
    checkbox.className = "item-checkbox-input";
    checkbox.checked = Boolean(item.isCompleted);
    checkbox.setAttribute("aria-label", `Toggle "${item.title}"`);

    const visual = document.createElement("span");
    visual.className = "item-checkbox-custom";
    visual.setAttribute("aria-hidden", "true");
    if (item.isCompleted) {
        visual.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6 9 17l-5-5"/></svg>`;
    }

    const label = document.createElement("label");
    label.htmlFor = checkboxId;
    label.className = `item-title-label${item.isCompleted ? " is-completed" : ""}`;
    label.textContent = item.title;

    checkbox.addEventListener("change", () => {
        item.isCompleted = !item.isCompleted;
        item.displayDate = item.isCompleted
            ? new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
            : "";
        logActivity(task.id, `${item.isCompleted ? "Completed" : "Reopened"} "${item.title}"`);
        persistState();
        render();
    });

    main.append(grip, checkbox, visual, label);

    const meta = document.createElement("div");
    meta.className = "checklist-item-meta";

    if (item.displayDate) {
        const dateEl = document.createElement("span");
        dateEl.className = "item-date-text";
        dateEl.textContent = item.displayDate;
        meta.appendChild(dateEl);
    }

    const actions = document.createElement("div");
    actions.className = "item-actions-group";

    const upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "item-icon-btn";
    upBtn.setAttribute("aria-label", `Move "${item.title}" up`);
    upBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m18 15-6-6-6 6"/></svg>`;
    upBtn.addEventListener("click", () => {
        const list = getItems(task.id);
        const idx = list.findIndex((x) => x.id === item.id);
        if (idx > 0) {
            const [moved] = list.splice(idx, 1);
            list.splice(idx - 1, 0, moved);
            list.forEach((x, i) => { x.order = i; });
            persistState();
            render();
        }
    });

    const downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "item-icon-btn";
    downBtn.setAttribute("aria-label", `Move "${item.title}" down`);
    downBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>`;
    downBtn.addEventListener("click", () => {
        const list = getItems(task.id);
        const idx = list.findIndex((x) => x.id === item.id);
        if (idx >= 0 && idx < list.length - 1) {
            const [moved] = list.splice(idx, 1);
            list.splice(idx + 1, 0, moved);
            list.forEach((x, i) => { x.order = i; });
            persistState();
            render();
        }
    });

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "item-icon-btn";
    editBtn.setAttribute("aria-label", `Edit "${item.title}"`);
    editBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
    editBtn.addEventListener("click", () => {
        ui.editingItemId = item.id;
        refs.editInput.value = item.title;
        refs.editInput.setAttribute("aria-invalid", "false");
        refs.editError.textContent = "";
        refs.editDialog.showModal();
        refs.editInput.focus();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "item-icon-btn is-danger";
    delBtn.setAttribute("aria-label", `Delete "${item.title}"`);
    delBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`;
    delBtn.addEventListener("click", () => {
        ui.pendingDeleteId = item.id;
        refs.deleteItemTitle.textContent = item.title;
        refs.deleteDialog.showModal();
    });

    actions.append(upBtn, downBtn, editBtn, delBtn);
    meta.appendChild(actions);

    li.addEventListener("dragstart", () => { ui.draggedItemId = item.id; });
    li.addEventListener("dragover", (e) => { e.preventDefault(); });
    li.addEventListener("drop", (e) => {
        e.preventDefault();
        if (!ui.draggedItemId || ui.draggedItemId === item.id) return;
        const list = getItems(task.id);
        const fromIdx = list.findIndex((x) => x.id === ui.draggedItemId);
        const toIdx = list.findIndex((x) => x.id === item.id);
        if (fromIdx >= 0 && toIdx >= 0) {
            const [moved] = list.splice(fromIdx, 1);
            list.splice(toIdx, 0, moved);
            list.forEach((x, i) => { x.order = i; });
            ui.draggedItemId = null;
            persistState();
            render();
        }
    });

    li.append(main, meta);
    return li;
}

function render() {
    const task = getTask();
    const project = state.projects[task.projectId] || { name: "General Project" };
    const allItems = getItems(task.id);
    const q = ui.searchQuery.trim().toLowerCase();
    const filtered = q ? allItems.filter((x) => x.title.toLowerCase().includes(q)) : allItems;

    const completed = filtered.filter((x) => x.isCompleted);
    const remaining = filtered.filter((x) => !x.isCompleted);

    const totalAll = allItems.length;
    const completedAll = allItems.filter((x) => x.isCompleted).length;
    const remainingAll = totalAll - completedAll;
    const pct = totalAll === 0 ? 0 : Math.round((completedAll / totalAll) * 100);

    refs.breadcrumbTaskId.textContent = task.id;
    refs.breadcrumbProject.textContent = project.name;
    refs.pageSubtitle.textContent = `Track every step of ${task.title}.`;
    refs.summaryTaskId.textContent = task.id;
    refs.summaryTaskTitle.textContent = task.title;
    refs.summaryStatus.textContent = task.status;
    refs.summaryProject.textContent = project.name;
    refs.summaryPriority.textContent = task.priority;
    refs.summaryDueDate.textContent = `Due ${task.dueDate}`;

    refs.progressFill.style.width = `${pct}%`;
    refs.progressLabel.textContent = `${completedAll} of ${totalAll} complete (${pct}%)`;

    refs.completedCount.textContent = `Completed (${completed.length})`;
    refs.remainingCount.textContent = `Remaining (${remaining.length})`;
    refs.completedToggle.setAttribute("aria-expanded", String(ui.completedExpanded));
    refs.remainingToggle.setAttribute("aria-expanded", String(ui.remainingExpanded));

    refs.completedList.hidden = !ui.completedExpanded;
    refs.remainingList.hidden = !ui.remainingExpanded;
    refs.completedGroup.hidden = completed.length === 0;
    refs.remainingGroup.hidden = remaining.length === 0;
    refs.emptyState.hidden = filtered.length > 0;

    refs.completedList.replaceChildren();
    completed.forEach((item) => refs.completedList.appendChild(createRowElement(item, task)));

    refs.remainingList.replaceChildren();
    remaining.forEach((item) => refs.remainingList.appendChild(createRowElement(item, task)));

    refs.donutPercent.textContent = `${pct}%`;
    const circumference = 263.89;
    refs.donutRing.setAttribute("stroke-dashoffset", String(circumference - (circumference * pct) / 100));
    refs.statCompleted.textContent = String(completedAll);
    refs.statRemaining.textContent = String(remainingAll);
    refs.statTotal.textContent = String(totalAll);

    refs.infoStatus.textContent = task.status;
    refs.infoDueDate.textContent = task.dueDate;
    refs.infoProject.textContent = project.name;

    refs.infoAssignees.replaceChildren();
    (task.assigneeIds || []).forEach((memberId) => {
        const member = state.members[memberId];
        if (!member) return;
        const chip = document.createElement("div");
        chip.className = "assignee-chip";

        const init = document.createElement("span");
        init.className = "assignee-initials";
        init.textContent = member.initials;

        const name = document.createElement("span");
        name.textContent = member.name;

        chip.append(init, name);
        refs.infoAssignees.appendChild(chip);
    });

    refs.activityList.replaceChildren();
    state.activities.filter((a) => a.taskId === task.id).forEach((entry) => {
        const li = document.createElement("li");
        li.className = "activity-item-row";

        const ts = document.createElement("div");
        ts.className = "activity-timestamp";
        ts.textContent = entry.timestampLabel;

        const badge = document.createElement("span");
        badge.className = "activity-status-icon";
        badge.setAttribute("aria-hidden", "true");
        badge.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6 9 17l-5-5"/></svg>`;

        const body = document.createElement("div");
        const mainText = document.createElement("span");
        mainText.className = "activity-text-main";
        mainText.textContent = entry.summary;

        const actorText = document.createElement("span");
        actorText.className = "activity-text-actor";
        actorText.textContent = entry.actor;

        body.append(mainText, actorText);
        li.append(ts, badge, body);
        refs.activityList.appendChild(li);
    });
}

refs.mobileMenuBtn?.addEventListener("click", () => {
    const open = refs.sidebar.classList.toggle("is-open");
    refs.backdrop.classList.toggle("is-open", open);
    refs.mobileMenuBtn.setAttribute("aria-expanded", String(open));
});

refs.backdrop.addEventListener("click", () => {
    refs.sidebar.classList.remove("is-open");
    refs.backdrop.classList.remove("is-open");
    refs.mobileMenuBtn.setAttribute("aria-expanded", "false");
});

refs.searchInput?.addEventListener("input", (e) => {
    ui.searchQuery = e.target.value || "";
    render();
});

refs.completedToggle.addEventListener("click", () => {
    ui.completedExpanded = !ui.completedExpanded;
    render();
});

refs.remainingToggle.addEventListener("click", () => {
    ui.remainingExpanded = !ui.remainingExpanded;
    render();
});

refs.emptyAddBtn.addEventListener("click", () => refs.quickAddInput.focus());

refs.quickAddForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (ui.submitting) return;
    ui.submitting = true;

    const result = validateTitle(refs.quickAddInput.value);
    if (!result.ok) {
        refs.quickAddInput.setAttribute("aria-invalid", "true");
        refs.quickAddError.textContent = result.error;
        refs.quickAddInput.focus();
        ui.submitting = false;
        return;
    }

    const task = getTask();
    const current = getItems(task.id);
    const newId = `chk-${Date.now()}`;
    state.checklistItems[newId] = {
        id: newId,
        taskId: task.id,
        title: result.value,
        isCompleted: false,
        order: current.length,
        displayDate: ""
    };
    task.checklistIds.push(newId);
    logActivity(task.id, `Added "${result.value}"`);
    persistState();

    refs.quickAddInput.value = "";
    refs.quickAddInput.setAttribute("aria-invalid", "false");
    refs.quickAddError.textContent = "";
    ui.remainingExpanded = true;
    ui.submitting = false;
    render();
});

refs.cancelDeleteBtn.addEventListener("click", () => {
    ui.pendingDeleteId = null;
    refs.deleteDialog.close();
});

refs.confirmDeleteBtn.addEventListener("click", () => {
    if (!ui.pendingDeleteId) return;
    const item = state.checklistItems[ui.pendingDeleteId];
    if (item) {
        const task = getTask();
        delete state.checklistItems[ui.pendingDeleteId];
        task.checklistIds = task.checklistIds.filter((id) => id !== ui.pendingDeleteId);
        reindex(task.id);
        logActivity(task.id, `Removed "${item.title}"`);
        persistState();
    }
    ui.pendingDeleteId = null;
    refs.deleteDialog.close();
    render();
});

refs.cancelEditBtn.addEventListener("click", () => {
    ui.editingItemId = null;
    refs.editDialog.close();
});

refs.editForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!ui.editingItemId) return;
    const item = state.checklistItems[ui.editingItemId];
    const result = validateTitle(refs.editInput.value);
    if (!result.ok) {
        refs.editInput.setAttribute("aria-invalid", "true");
        refs.editError.textContent = result.error;
        refs.editInput.focus();
        return;
    }
    if (item) {
        const oldTitle = item.title;
        item.title = result.value;
        logActivity(item.taskId, `Renamed "${oldTitle}" to "${item.title}"`);
        persistState();
    }
    ui.editingItemId = null;
    refs.editDialog.close();
    render();
});

if (LIVE) {
    const note = refs.deleteItemTitle?.parentElement;

    if (note) {
        note.replaceChildren("Are you sure you want to remove ", refs.deleteItemTitle, "? This deletes it from the task.");
    }
}

if (LIVE) {
    sync = liveApi.createChecklistSync({
        onSynced: () => render(),
        onError: async (error) => {
            const fresh = await liveApi.loadChecklistState().catch(() => null);

            if (fresh) {
                state = fresh;
                sync.reset(state);
            }
            refs.quickAddError.textContent = error?.message || "The change could not be saved.";
            render();
        }
    });
    sync.reset(state);
}

render();
