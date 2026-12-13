/**
 * TaskFlow — page script (07-board-settings).
 */

import { isApiMode } from "../../api/client.js";

/* API mode: the board's columns, WIP limits and default column come from the backend (services/api/kanban-settings-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/kanban-settings-live.js") : null;
let LIVE = null;

if (liveApi) {
    const outcome = await liveApi.loadSettingsState().then((state) => ({ state }), (error) => ({ error }));

    if (!outcome.state) {
        const box = document.createElement("div");

        box.setAttribute("role", "alert");
        box.style.cssText = "margin:24px;padding:16px 20px;border:1px solid #e5d5d5;border-radius:12px;background:#fff7f7;color:#7a2e2e";
        box.textContent = outcome.error?.message || "No project found. Create a project first.";
        (document.querySelector("main") || document.body).replaceChildren(box);
        throw new Error("kanban settings: nothing to show");
    }

    LIVE = outcome.state;
}

const STORAGE_KEY = "taskflow_demo_store_v1";
const SCHEMA_VERSION = 1;

const COLUMN_COLOR_TOKENS = [
    { key: "slate", label: "Slate Gray", hex: "#94A3B8" },
    { key: "sage", label: "Sage Green", hex: "#4CAF7B" },
    { key: "terracotta", label: "Terracotta", hex: "#C96F4A" },
    { key: "olive", label: "Olive Green", hex: "#2E7D32" },
    { key: "forest", label: "Deep Forest", hex: "#123B31" }
];

const SEED_DATA = {
    schemaVersion: SCHEMA_VERSION,
    currentUser: {
        id: "usr_mr",
        initials: "MR",
        name: "Maya Rahman",
        workspaceName: "My Creative Studio",
        workspacePlan: "Freelancer",
        role: "owner"
    },
    project: {
        id: "proj_restaurant_web",
        name: "Restaurant Website"
    },
    board: {
        id: "brd_restaurant_main",
        projectId: "proj_restaurant_web",
        enforceWipLimits: true,
        defaultColumnId: "col_todo",
        columns: [
            { id: "col_todo", name: "To Do", statusKey: "todo", colorToken: "slate", order: 0, wipLimit: 6, isDone: false },
            { id: "col_in_progress", name: "In Progress", statusKey: "in_progress", colorToken: "sage", order: 1, wipLimit: 4, isDone: false },
            { id: "col_in_review", name: "In Review", statusKey: "in_review", colorToken: "terracotta", order: 2, wipLimit: 3, isDone: false },
            { id: "col_done", name: "Done", statusKey: "done", colorToken: "olive", order: 3, wipLimit: null, isDone: true }
        ]
    },
    tasks: [
        { id: "tsk_101", projectId: "proj_restaurant_web", title: "Build reservation form", status: "todo", columnId: "col_todo", priority: "high", isArchived: false },
        { id: "tsk_102", projectId: "proj_restaurant_web", title: "Optimize menu images", status: "todo", columnId: "col_todo", priority: "medium", isArchived: false },
        { id: "tsk_103", projectId: "proj_restaurant_web", title: "Prepare handoff checklist", status: "todo", columnId: "col_todo", priority: "low", isArchived: false },
        { id: "tsk_104", projectId: "proj_restaurant_web", title: "Implement navigation", status: "in_progress", columnId: "col_in_progress", priority: "high", isArchived: false },
        { id: "tsk_105", projectId: "proj_restaurant_web", title: "Integrate contact form", status: "in_progress", columnId: "col_in_progress", priority: "medium", isArchived: false },
        { id: "tsk_106", projectId: "proj_restaurant_web", title: "Polish homepage animations", status: "in_progress", columnId: "col_in_progress", priority: "medium", isArchived: false },
        { id: "tsk_107", projectId: "proj_restaurant_web", title: "Finalize homepage design", status: "in_review", columnId: "col_in_review", priority: "high", isArchived: false },
        { id: "tsk_108", projectId: "proj_restaurant_web", title: "Review accessibility fixes", status: "in_review", columnId: "col_in_review", priority: "medium", isArchived: false },
        { id: "tsk_109", projectId: "proj_restaurant_web", title: "Set up project structure", status: "done", columnId: "col_done", priority: "medium", isArchived: false },
        { id: "tsk_110", projectId: "proj_restaurant_web", title: "Approve sitemap", status: "done", columnId: "col_done", priority: "low", isArchived: false }
    ]
};

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function loadStoreState() {
    if (LIVE) {
        return clone(LIVE);
    }
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            const initial = clone(SEED_DATA);
            persistStoreState(initial);
            return initial;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !parsed.board || !Array.isArray(parsed.tasks)) {
            const reset = clone(SEED_DATA);
            persistStoreState(reset);
            return reset;
        }
        return parsed;
    } catch {
        return clone(SEED_DATA);
    }
}

function persistStoreState(state) {
    if (LIVE) {
        return true;
    }
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        return true;
    } catch {
        return false;
    }
}

function getPermissions(state) {
    const role = state?.currentUser?.role || "viewer";
    return {
        role,
        canManageBoard: role === "owner" || role === "admin"
    };
}

function getActiveTasksByColumn(tasks, columnId) {
    return tasks.filter((task) => !task.isArchived && task.columnId === columnId);
}

function slugifyStatusKey(rawName) {
    const cleaned = String(rawName || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");

    return cleaned || "custom_stage";
}

function validateColumnName(name, columns, currentColumnId = null) {
    const trimmed = String(name || "").trim();

    if (!trimmed) {
        return { valid: false, message: "Column name is required." };
    }

    if (trimmed.length < 2 || trimmed.length > 32) {
        return { valid: false, message: "Column name must be 2 to 32 characters." };
    }

    const duplicate = columns.some(
        (col) => col.id !== currentColumnId && col.name.trim().toLowerCase() === trimmed.toLowerCase()
    );

    if (duplicate) {
        return { valid: false, message: "Another column already uses this name." };
    }

    return { valid: true, message: "" };
}

function validateWipLimit(rawValue) {
    if (rawValue === "" || rawValue === null || rawValue === undefined) {
        return { valid: true, value: null, message: "" };
    }

    const parsed = Number(rawValue);

    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 99) {
        return { valid: false, value: null, message: "WIP limit must be between 1 and 99." };
    }

    return { valid: true, value: parsed, message: "" };
}

function validateBoardDraft(draft) {
    const errors = [];

    if (!Array.isArray(draft.columns) || draft.columns.length === 0) {
        errors.push({ field: "columns", message: "At least one workflow column is required." });
        return { valid: false, errors };
    }

    draft.columns.forEach((col) => {
        const nameCheck = validateColumnName(col.name, draft.columns, col.id);
        if (!nameCheck.valid) {
            errors.push({ field: `name-${col.id}`, columnId: col.id, message: nameCheck.message });
        }

        const wipCheck = validateWipLimit(col.wipLimit);
        if (!wipCheck.valid) {
            errors.push({ field: `wip-${col.id}`, columnId: col.id, message: wipCheck.message });
        }
    });

    const hasDefault = draft.columns.some((col) => col.id === draft.defaultColumnId);
    if (!hasDefault) {
        errors.push({ field: "defaultColumnId", message: "Select a valid default column for new tasks." });
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

const elements = {
    sidebar: document.getElementById("app-sidebar"),
    sidebarBackdrop: document.querySelector("[data-sidebar-backdrop]"),
    mobileMenuBtn: document.querySelector("[data-mobile-menu-btn]"),
    workspaceName: document.querySelector("[data-workspace-name]"),
    workspacePlan: document.querySelector("[data-workspace-plan]"),
    userInitials: document.querySelector("[data-user-initials]"),
    projectName: document.querySelector("[data-project-name]"),
    projectBreadcrumb: document.querySelector("[data-project-breadcrumb]"),
    roleLabel: document.querySelector("[data-role-label]"),
    toggleRoleBtn: document.querySelector("[data-toggle-role-btn]"),
    statusBanner: document.querySelector("[data-status-banner]"),
    statusBannerText: document.querySelector("[data-status-banner-text]"),
    addColumnBtn: document.querySelector("[data-add-column-btn]"),
    columnsTbody: document.querySelector("[data-columns-tbody]"),
    enforceWipToggle: document.querySelector("[data-enforce-wip-toggle]"),
    defaultColumnSelect: document.querySelector("[data-default-column-select]"),
    previewGrid: document.querySelector("[data-preview-grid]"),
    previewFilter: document.querySelector("[data-preview-filter]"),
    unsavedStatus: document.querySelector("[data-unsaved-status]"),
    unsavedTitle: document.querySelector("[data-unsaved-title]"),
    unsavedSubtitle: document.querySelector("[data-unsaved-subtitle]"),
    cancelBtn: document.querySelector("[data-cancel-btn]"),
    saveBtn: document.querySelector("[data-save-btn]"),
    addDialog: document.querySelector("[data-add-dialog]"),
    addDialogForm: document.querySelector("[data-add-dialog-form]"),
    newColNameInput: document.getElementById("new-col-name"),
    newColColorSelect: document.getElementById("new-col-color"),
    newColWipInput: document.getElementById("new-col-wip"),
    addNameError: document.querySelector("[data-add-name-error]"),
    addWipError: document.querySelector("[data-add-wip-error]"),
    closeAddDialogBtn: document.querySelector("[data-close-add-dialog]"),
    removeDialog: document.querySelector("[data-remove-dialog]"),
    removeDialogForm: document.querySelector("[data-remove-dialog-form]"),
    removeDialogDesc: document.querySelector("[data-remove-dialog-desc]"),
    migrationField: document.querySelector("[data-migration-field]"),
    migrateTargetSelect: document.querySelector("[data-migrate-target-select]"),
    confirmRemoveBtn: document.querySelector("[data-confirm-remove-btn]"),
    closeRemoveDialogBtn: document.querySelector("[data-close-remove-dialog]")
};

const appState = {
    persisted: null,
    boardDraft: null,
    tasksDraft: [],
    editingColumnId: null,
    pendingRemovalColumnId: null,
    draggedColumnId: null,
    previewSearchTerm: "",
    isDirty: false,
    isSaving: false
};

function getColorHex(tokenKey) {
    const found = COLUMN_COLOR_TOKENS.find((item) => item.key === tokenKey);
    return found ? found.hex : COLUMN_COLOR_TOKENS[0].hex;
}

function showBanner(type, message) {
    if (!elements.statusBanner) {
        return;
    }
    elements.statusBanner.hidden = false;
    elements.statusBanner.className = `status-banner status-banner--${type}`;
    elements.statusBannerText.textContent = message;
}

function hideBanner() {
    if (elements.statusBanner) {
        elements.statusBanner.hidden = true;
    }
}

function computeDirtyState() {
    const currentSnapshot = JSON.stringify({
        board: appState.boardDraft,
        tasks: appState.tasksDraft
    });
    const savedSnapshot = JSON.stringify({
        board: appState.persisted.board,
        tasks: appState.persisted.tasks
    });

    appState.isDirty = currentSnapshot !== savedSnapshot;
}

function createStageStatusIcon(column, colorHex) {
    const wrapper = document.createElement("span");
    wrapper.className = "status-dot-icon";
    wrapper.setAttribute("aria-hidden", "true");

    if (column.isDone || column.statusKey === "done") {
        wrapper.style.backgroundColor = colorHex;
        wrapper.style.color = "#FFFFFF";
        wrapper.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>`;
    } else {
        wrapper.style.border = `2px solid ${colorHex}`;
    }

    return wrapper;
}

function renderShellAndPermissions() {
    const { currentUser, project } = appState.persisted;
    const permissions = getPermissions(appState.persisted);

    if (elements.workspaceName) elements.workspaceName.textContent = currentUser.workspaceName;
    if (elements.workspacePlan) elements.workspacePlan.textContent = currentUser.workspacePlan;
    if (elements.userInitials) elements.userInitials.textContent = currentUser.initials;
    if (elements.projectName) elements.projectName.textContent = project.name;
    if (elements.projectBreadcrumb) elements.projectBreadcrumb.textContent = project.name;

    elements.roleLabel.textContent = permissions.canManageBoard ? "Owner" : "Viewer (Read-Only)";
    elements.toggleRoleBtn.textContent = permissions.canManageBoard ? "Switch to Viewer" : "Switch to Owner";

    elements.addColumnBtn.disabled = !permissions.canManageBoard;
    elements.enforceWipToggle.disabled = !permissions.canManageBoard;
    elements.defaultColumnSelect.disabled = !permissions.canManageBoard;

    if (!permissions.canManageBoard) {
        showBanner("warning", "Read-only mode: Viewer accounts cannot modify Kanban board settings (demo role simulation).");
    }
}

function renderColumnsTable() {
    const permissions = getPermissions(appState.persisted);
    const canEdit = permissions.canManageBoard;
    const columns = appState.boardDraft.columns;

    elements.columnsTbody.innerHTML = "";

    columns.forEach((column, index) => {
        const tr = document.createElement("tr");
        tr.dataset.columnId = column.id;
        tr.draggable = canEdit && appState.editingColumnId === null;

        const colorHex = getColorHex(column.colorToken);
        const columnTasks = getActiveTasksByColumn(appState.tasksDraft, column.id);

        // 1. Order Cell
        const tdOrder = document.createElement("td");
        const orderWrap = document.createElement("div");
        orderWrap.className = "order-cell";

        const dragHandle = document.createElement("span");
        dragHandle.className = "drag-handle";
        dragHandle.title = "Drag to reorder";
        dragHandle.setAttribute("aria-hidden", "true");
        dragHandle.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>`;

        const arrowsWrap = document.createElement("div");
        arrowsWrap.className = "reorder-arrows";

        const moveUpBtn = document.createElement("button");
        moveUpBtn.type = "button";
        moveUpBtn.className = "reorder-btn";
        moveUpBtn.setAttribute("aria-label", `Move ${column.name} up`);
        moveUpBtn.disabled = !canEdit || index === 0;
        moveUpBtn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>`;
        moveUpBtn.addEventListener("click", () => moveColumn(index, index - 1));

        const moveDownBtn = document.createElement("button");
        moveDownBtn.type = "button";
        moveDownBtn.className = "reorder-btn";
        moveDownBtn.setAttribute("aria-label", `Move ${column.name} down`);
        moveDownBtn.disabled = !canEdit || index === columns.length - 1;
        moveDownBtn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>`;
        moveDownBtn.addEventListener("click", () => moveColumn(index, index + 1));

        arrowsWrap.append(moveUpBtn, moveDownBtn);
        orderWrap.append(dragHandle, arrowsWrap);
        tdOrder.appendChild(orderWrap);

        // 2. Column Name Cell
        const tdName = document.createElement("td");
        const nameWrap = document.createElement("div");
        nameWrap.className = "col-name-wrap";
        nameWrap.appendChild(createStageStatusIcon(column, colorHex));

        if (appState.editingColumnId === column.id && canEdit) {
            const input = document.createElement("input");
            input.type = "text";
            input.className = "col-name-input";
            input.value = column.name;
            input.maxLength = 32;
            input.setAttribute("aria-label", `Rename ${column.name}`);

            const commitRename = () => {
                const check = validateColumnName(input.value, columns, column.id);
                if (!check.valid) {
                    input.setAttribute("aria-invalid", "true");
                    showBanner("error", check.message);
                    input.focus();
                    return;
                }
                hideBanner();
                column.name = input.value.trim();
                appState.editingColumnId = null;
                refreshAllViews();
            };

            input.addEventListener("keydown", (event) => {
                if (event.key === "Enter") {
                    event.preventDefault();
                    commitRename();
                } else if (event.key === "Escape") {
                    appState.editingColumnId = null;
                    hideBanner();
                    refreshAllViews();
                }
            });

            input.addEventListener("blur", commitRename);
            nameWrap.appendChild(input);
            requestAnimationFrame(() => input.focus());
        } else {
            const nameSpan = document.createElement("span");
            nameSpan.className = "col-name-text";
            nameSpan.textContent = column.name;
            nameWrap.appendChild(nameSpan);
        }
        tdName.appendChild(nameWrap);

        // 3. Stable Key Cell
        const tdKey = document.createElement("td");
        const keyBadge = document.createElement("span");
        keyBadge.className = "stable-key-badge";
        keyBadge.textContent = column.statusKey;
        tdKey.appendChild(keyBadge);

        // 4. Task Count Cell
        const tdCount = document.createElement("td");
        tdCount.className = "col-center task-count-cell";
        tdCount.textContent = String(columnTasks.length);

        // 5. WIP Limit Cell
        const tdWip = document.createElement("td");
        tdWip.className = "col-center";
        const wipBox = document.createElement("div");
        wipBox.className = "wip-control";

        const wipInput = document.createElement("input");
        wipInput.type = "text";
        wipInput.inputMode = "numeric";
        wipInput.className = "wip-input";
        wipInput.value = column.wipLimit === null ? "—" : String(column.wipLimit);
        wipInput.setAttribute("aria-label", `WIP limit for ${column.name}`);
        wipInput.disabled = !canEdit;

        wipInput.addEventListener("change", () => {
            const raw = wipInput.value.trim();
            if (raw === "" || raw === "—" || raw === "-") {
                column.wipLimit = null;
                hideBanner();
                refreshAllViews();
                return;
            }
            const check = validateWipLimit(raw);
            if (!check.valid) {
                wipInput.value = column.wipLimit === null ? "—" : String(column.wipLimit);
                showBanner("error", check.message);
                return;
            }
            column.wipLimit = check.value;
            hideBanner();
            refreshAllViews();
        });

        const wipStepper = document.createElement("div");
        wipStepper.className = "wip-stepper";

        const incBtn = document.createElement("button");
        incBtn.type = "button";
        incBtn.className = "wip-step-btn";
        incBtn.setAttribute("aria-label", `Increase WIP limit for ${column.name}`);
        incBtn.disabled = !canEdit;
        incBtn.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="18 15 12 9 6 15"/></svg>`;
        incBtn.addEventListener("click", () => {
            column.wipLimit = column.wipLimit === null ? 1 : Math.min(99, column.wipLimit + 1);
            refreshAllViews();
        });

        const decBtn = document.createElement("button");
        decBtn.type = "button";
        decBtn.className = "wip-step-btn";
        decBtn.setAttribute("aria-label", `Decrease WIP limit for ${column.name}`);
        decBtn.disabled = !canEdit;
        decBtn.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="6 9 12 15 18 9"/></svg>`;
        decBtn.addEventListener("click", () => {
            if (column.wipLimit === null || column.wipLimit <= 1) {
                column.wipLimit = null;
            } else {
                column.wipLimit -= 1;
            }
            refreshAllViews();
        });

        wipStepper.append(incBtn, decBtn);
        wipBox.append(wipInput, wipStepper);
        tdWip.appendChild(wipBox);

        // 6. Color Token Cell
        const tdColor = document.createElement("td");
        tdColor.className = "col-center";
        const colorWrap = document.createElement("div");
        colorWrap.className = "color-picker-wrap";

        const swatch = document.createElement("span");
        swatch.className = "color-swatch-preview";
        swatch.style.backgroundColor = colorHex;
        swatch.setAttribute("aria-hidden", "true");

        const colorSelect = document.createElement("select");
        colorSelect.className = "color-select";
        colorSelect.setAttribute("aria-label", `Color for ${column.name}`);
        colorSelect.disabled = !canEdit;

        COLUMN_COLOR_TOKENS.forEach((token) => {
            const opt = document.createElement("option");
            opt.value = token.key;
            opt.textContent = token.label;
            opt.selected = token.key === column.colorToken;
            colorSelect.appendChild(opt);
        });

        colorSelect.addEventListener("change", () => {
            column.colorToken = colorSelect.value;
            refreshAllViews();
        });

        colorWrap.append(swatch, colorSelect);
        tdColor.appendChild(colorWrap);

        // 7. Actions Cell
        const tdActions = document.createElement("td");
        tdActions.className = "col-right";
        const actionsWrap = document.createElement("div");
        actionsWrap.className = "row-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "row-icon-btn";
        editBtn.setAttribute("aria-label", `Rename ${column.name}`);
        editBtn.title = "Rename column";
        editBtn.disabled = !canEdit;
        editBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>`;
        editBtn.addEventListener("click", () => {
            appState.editingColumnId = column.id;
            renderColumnsTable();
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "row-icon-btn row-icon-btn--danger";
        deleteBtn.setAttribute("aria-label", `Remove ${column.name}`);
        deleteBtn.title = columns.length <= 1 ? "At least one column is required" : "Remove column";
        deleteBtn.disabled = !canEdit || columns.length <= 1;
        deleteBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`;
        deleteBtn.addEventListener("click", () => openRemoveColumnDialog(column.id));

        actionsWrap.append(editBtn, deleteBtn);
        tdActions.appendChild(actionsWrap);

        // Drag & Drop Handlers
        tr.addEventListener("dragstart", () => {
            appState.draggedColumnId = column.id;
            tr.classList.add("is-dragging");
        });

        tr.addEventListener("dragend", () => {
            appState.draggedColumnId = null;
            tr.classList.remove("is-dragging");
        });

        tr.addEventListener("dragover", (event) => {
            if (!appState.draggedColumnId || appState.draggedColumnId === column.id) {
                return;
            }
            event.preventDefault();
            tr.classList.add("is-drop-target");
        });

        tr.addEventListener("dragleave", () => {
            tr.classList.remove("is-drop-target");
        });

        tr.addEventListener("drop", (event) => {
            event.preventDefault();
            tr.classList.remove("is-drop-target");
            if (!appState.draggedColumnId || appState.draggedColumnId === column.id) {
                return;
            }
            const fromIndex = columns.findIndex((c) => c.id === appState.draggedColumnId);
            const toIndex = columns.findIndex((c) => c.id === column.id);
            moveColumn(fromIndex, toIndex);
        });

        tr.append(tdOrder, tdName, tdKey, tdCount, tdWip, tdColor, tdActions);
        elements.columnsTbody.appendChild(tr);
    });
}

function renderBoardRules() {
    elements.enforceWipToggle.setAttribute("aria-checked", String(Boolean(appState.boardDraft.enforceWipLimits)));

    elements.defaultColumnSelect.innerHTML = "";
    appState.boardDraft.columns.forEach((col) => {
        const option = document.createElement("option");
        option.value = col.id;
        option.textContent = col.name;
        option.selected = col.id === appState.boardDraft.defaultColumnId;
        elements.defaultColumnSelect.appendChild(option);
    });
}

function renderLiveBoardPreview() {
    const query = appState.previewSearchTerm.trim().toLowerCase();
    elements.previewGrid.innerHTML = "";

    appState.boardDraft.columns.forEach((column) => {
        const lane = document.createElement("div");
        lane.className = "preview-lane";

        const allTasksInCol = getActiveTasksByColumn(appState.tasksDraft, column.id);
        const visibleTasks = query
            ? allTasksInCol.filter((t) => t.title.toLowerCase().includes(query))
            : allTasksInCol;

        const isOverWip =
            appState.boardDraft.enforceWipLimits &&
            column.wipLimit !== null &&
            allTasksInCol.length > column.wipLimit;

        if (isOverWip) {
            lane.classList.add("is-over-wip");
        }

        const header = document.createElement("div");
        header.className = "preview-lane-header";

        const titleWrap = document.createElement("div");
        titleWrap.className = "preview-lane-title-wrap";
        titleWrap.appendChild(createStageStatusIcon(column, getColorHex(column.colorToken)));

        const title = document.createElement("span");
        title.className = "preview-lane-title";
        title.textContent = column.name;
        titleWrap.appendChild(title);

        const count = document.createElement("span");
        count.className = "preview-lane-count";
        count.textContent = `(${allTasksInCol.length})`;

        header.append(titleWrap, count);
        lane.appendChild(header);

        if (visibleTasks.length === 0) {
            const emptyMsg = document.createElement("p");
            emptyMsg.className = "preview-empty-lane";
            emptyMsg.textContent = query ? "No matching tasks" : "No tasks in stage";
            lane.appendChild(emptyMsg);
        } else {
            visibleTasks.forEach((task) => {
                const card = document.createElement("article");
                card.className = "preview-task-card";

                const taskTitle = document.createElement("h3");
                taskTitle.className = "preview-task-title";
                taskTitle.textContent = task.title;

                const badge = document.createElement("span");
                const priorityLevel = task.priority || "medium";
                badge.className = `priority-pill priority-pill--${priorityLevel}`;
                const formattedLabel = priorityLevel.charAt(0).toUpperCase() + priorityLevel.slice(1);
                badge.innerHTML = `<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg><span>${formattedLabel}</span>`;

                card.append(taskTitle, badge);
                lane.appendChild(card);
            });
        }

        elements.previewGrid.appendChild(lane);
    });
}

function renderFooterBar() {
    const canEdit = getPermissions(appState.persisted).canManageBoard;
    computeDirtyState();

    if (appState.isDirty) {
        elements.unsavedStatus.classList.remove("is-clean");
        elements.unsavedTitle.textContent = "Unsaved changes";
        elements.unsavedSubtitle.textContent = "You have unsaved changes to your board settings.";
    } else {
        elements.unsavedStatus.classList.add("is-clean");
        elements.unsavedTitle.textContent = LIVE ? "All changes saved" : "All changes saved (local demo)";
        elements.unsavedSubtitle.textContent = "Your board configuration matches the current workspace state.";
    }

    elements.cancelBtn.disabled = !appState.isDirty || appState.isSaving;
    elements.saveBtn.disabled = !canEdit || !appState.isDirty || appState.isSaving;
}

function refreshAllViews() {
    renderShellAndPermissions();
    renderColumnsTable();
    renderBoardRules();
    renderLiveBoardPreview();
    renderFooterBar();
}

function moveColumn(fromIndex, toIndex) {
    const cols = appState.boardDraft.columns;
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= cols.length || toIndex >= cols.length) {
        return;
    }
    const [moved] = cols.splice(fromIndex, 1);
    cols.splice(toIndex, 0, moved);
    refreshAllViews();
}

function openAddColumnDialog() {
    elements.addDialogForm.reset();
    elements.addNameError.textContent = "";
    elements.addWipError.textContent = "";
    elements.newColNameInput.removeAttribute("aria-invalid");
    elements.newColWipInput.removeAttribute("aria-invalid");

    elements.newColColorSelect.innerHTML = "";
    COLUMN_COLOR_TOKENS.forEach((token) => {
        const opt = document.createElement("option");
        opt.value = token.key;
        opt.textContent = token.label;
        elements.newColColorSelect.appendChild(opt);
    });

    elements.addDialog.showModal();
    elements.newColNameInput.focus();
}

function handleAddColumnSubmit(event) {
    event.preventDefault();

    const nameCheck = validateColumnName(elements.newColNameInput.value, appState.boardDraft.columns);
    const wipCheck = validateWipLimit(elements.newColWipInput.value);

    elements.addNameError.textContent = nameCheck.valid ? "" : nameCheck.message;
    elements.addWipError.textContent = wipCheck.valid ? "" : wipCheck.message;

    if (!nameCheck.valid) {
        elements.newColNameInput.setAttribute("aria-invalid", "true");
        elements.newColNameInput.focus();
        return;
    }
    elements.newColNameInput.removeAttribute("aria-invalid");

    if (!wipCheck.valid) {
        elements.newColWipInput.setAttribute("aria-invalid", "true");
        elements.newColWipInput.focus();
        return;
    }
    elements.newColWipInput.removeAttribute("aria-invalid");

    const baseSlug = slugifyStatusKey(elements.newColNameInput.value);
    const existingKeys = new Set(appState.boardDraft.columns.map((c) => c.statusKey));
    let uniqueSlug = baseSlug;
    let suffix = 2;
    while (existingKeys.has(uniqueSlug)) {
        uniqueSlug = `${baseSlug}_${suffix}`;
        suffix += 1;
    }

    appState.boardDraft.columns.push({
        id: `col_${Date.now()}`,
        name: elements.newColNameInput.value.trim(),
        statusKey: uniqueSlug,
        colorToken: elements.newColColorSelect.value,
        order: appState.boardDraft.columns.length,
        wipLimit: wipCheck.value,
        isDone: false
    });

    elements.addDialog.close();
    hideBanner();
    refreshAllViews();
}

function openRemoveColumnDialog(columnId) {
    const column = appState.boardDraft.columns.find((c) => c.id === columnId);
    if (!column) {
        return;
    }

    appState.pendingRemovalColumnId = columnId;
    const assignedTasks = getActiveTasksByColumn(appState.tasksDraft, columnId);
    const otherColumns = appState.boardDraft.columns.filter((c) => c.id !== columnId);

    elements.migrateTargetSelect.innerHTML = "";
    otherColumns.forEach((other) => {
        const opt = document.createElement("option");
        opt.value = other.id;
        opt.textContent = other.name;
        elements.migrateTargetSelect.appendChild(opt);
    });

    if (assignedTasks.length > 0) {
        elements.removeDialogDesc.textContent = `"${column.name}" currently contains ${assignedTasks.length} active task(s). Select a destination stage before removing this column so no tasks are orphaned.`;
        elements.migrationField.hidden = false;
        elements.confirmRemoveBtn.textContent = `Move ${assignedTasks.length} Task(s) & Remove`;
    } else {
        elements.removeDialogDesc.textContent = `"${column.name}" has 0 tasks and can be safely removed from this workflow.`;
        elements.migrationField.hidden = true;
        elements.confirmRemoveBtn.textContent = "Remove Column";
    }

    elements.removeDialog.showModal();
}

function handleRemoveColumnSubmit(event) {
    event.preventDefault();
    const targetRemoveId = appState.pendingRemovalColumnId;
    if (!targetRemoveId) {
        return;
    }

    const destinationId = elements.migrateTargetSelect.value;
    const destinationCol = appState.boardDraft.columns.find((c) => c.id === destinationId);

    if (destinationCol) {
        appState.tasksDraft = appState.tasksDraft.map((task) => {
            if (task.columnId === targetRemoveId) {
                return {
                    ...task,
                    columnId: destinationCol.id,
                    status: destinationCol.statusKey
                };
            }
            return task;
        });
    }

    appState.boardDraft.columns = appState.boardDraft.columns.filter((c) => c.id !== targetRemoveId);

    if (appState.boardDraft.defaultColumnId === targetRemoveId && appState.boardDraft.columns.length > 0) {
        appState.boardDraft.defaultColumnId = appState.boardDraft.columns[0].id;
    }

    appState.pendingRemovalColumnId = null;
    elements.removeDialog.close();
    refreshAllViews();
}

function handleSaveSettings() {
    if (appState.isSaving) {
        return;
    }

    const validation = validateBoardDraft(appState.boardDraft);
    if (!validation.valid) {
        showBanner("error", validation.errors[0].message);
        return;
    }

    appState.isSaving = true;
    renderFooterBar();

    const normalizedColumns = appState.boardDraft.columns.map((col, idx) => ({
        ...col,
        order: idx
    }));
    const columnMap = new Map(normalizedColumns.map((col) => [col.id, col]));
    const safeDefaultId = columnMap.has(appState.boardDraft.defaultColumnId)
        ? appState.boardDraft.defaultColumnId
        : normalizedColumns[0].id;

    const reconciledTasks = appState.tasksDraft.map((task) => {
        const targetCol = columnMap.get(task.columnId) || columnMap.get(safeDefaultId);
        return {
            ...task,
            columnId: targetCol.id,
            status: targetCol.statusKey
        };
    });

    const nextState = {
        ...appState.persisted,
        board: {
            ...appState.persisted.board,
            enforceWipLimits: Boolean(appState.boardDraft.enforceWipLimits),
            defaultColumnId: safeDefaultId,
            columns: normalizedColumns
        },
        tasks: reconciledTasks
    };

    if (LIVE) {
        liveApi.saveBoard(LIVE.project.id, appState.persisted.board, nextState.board, appState.persisted.tasks, nextState.tasks).then((fresh) => {
            LIVE = fresh;
            appState.persisted = clone(fresh);
            appState.boardDraft = clone(fresh.board);
            appState.tasksDraft = clone(fresh.tasks);
            appState.isSaving = false;
            showBanner("success", "Board settings saved.");
            refreshAllViews();
        }, async (error) => {
            appState.isSaving = false;
            showBanner("error", error?.message || "Board settings could not be saved.");

            const fresh = await liveApi.loadSettingsState().catch(() => null);

            if (fresh) {
                LIVE = fresh;
                appState.persisted = clone(fresh);
                appState.boardDraft = clone(fresh.board);
                appState.tasksDraft = clone(fresh.tasks);
            }

            refreshAllViews();
        });

        return;
    }

    const saved = persistStoreState(nextState);
    appState.isSaving = false;

    if (!saved) {
        showBanner("error", "Unable to write board settings to local browser storage.");
        renderFooterBar();
        return;
    }

    appState.persisted = clone(nextState);
    appState.boardDraft = clone(nextState.board);
    appState.tasksDraft = clone(nextState.tasks);

    showBanner("success", "Board settings saved to local demo storage (demo/local only).");
    refreshAllViews();
}

function handleCancelEdits() {
    appState.boardDraft = clone(appState.persisted.board);
    appState.tasksDraft = clone(appState.persisted.tasks);
    appState.editingColumnId = null;
    hideBanner();
    refreshAllViews();
}

function bindEvents() {
    elements.mobileMenuBtn?.addEventListener("click", () => {
        const isOpen = elements.sidebar.classList.toggle("is-open");
        elements.sidebarBackdrop.classList.toggle("is-open", isOpen);
        elements.mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
    });

    elements.sidebarBackdrop.addEventListener("click", () => {
        elements.sidebar.classList.remove("is-open");
        elements.sidebarBackdrop.classList.remove("is-open");
        elements.mobileMenuBtn.setAttribute("aria-expanded", "false");
    });

    document.querySelectorAll("[data-demo-nav]").forEach((el) => {
        el.addEventListener("click", (event) => {
            event.preventDefault();
            const label = el.getAttribute("data-demo-nav");
            showBanner("warning", `Demo navigation preview: "${label}" route is outside the Board Settings standalone view.`);
        });
    });

    elements.toggleRoleBtn.addEventListener("click", () => {
        const nextRole = appState.persisted.currentUser.role === "owner" ? "viewer" : "owner";
        appState.persisted.currentUser.role = nextRole;
        persistStoreState(appState.persisted);
        if (nextRole !== "owner") {
            handleCancelEdits();
        } else {
            hideBanner();
            refreshAllViews();
        }
    });

    elements.addColumnBtn.addEventListener("click", openAddColumnDialog);
    elements.closeAddDialogBtn.addEventListener("click", () => elements.addDialog.close());
    elements.addDialogForm.addEventListener("submit", handleAddColumnSubmit);

    elements.closeRemoveDialogBtn.addEventListener("click", () => elements.removeDialog.close());
    elements.removeDialogForm.addEventListener("submit", handleRemoveColumnSubmit);

    elements.enforceWipToggle.addEventListener("click", () => {
        appState.boardDraft.enforceWipLimits = !appState.boardDraft.enforceWipLimits;
        refreshAllViews();
    });

    elements.defaultColumnSelect.addEventListener("change", () => {
        appState.boardDraft.defaultColumnId = elements.defaultColumnSelect.value;
        refreshAllViews();
    });

    elements.previewFilter?.addEventListener("input", () => {
        appState.previewSearchTerm = elements.previewFilter.value;
        renderLiveBoardPreview();
    });

    elements.cancelBtn.addEventListener("click", handleCancelEdits);
    elements.saveBtn.addEventListener("click", handleSaveSettings);
}

function prepareLiveChrome() {
    /* The demo role switch and "enforce WIP" (not stored by the backend) do not exist in API mode. */
    elements.toggleRoleBtn.closest(".role-pill")?.setAttribute("hidden", "");
    elements.enforceWipToggle.closest(".rule-row")?.setAttribute("hidden", "");

    const routes = {
        "Overview": "../dashboard/index.html",
        "Projects": "../projects/index.html",
        "Tasks List": `../tasks/index.html`,
        "Kanban Board": `board.html?project=${LIVE.project.id}`
    };

    document.querySelectorAll("[data-demo-nav]").forEach((el) => {
        const label = el.getAttribute("data-demo-nav");
        const target = routes[label] ?? (el.hasAttribute("data-project-breadcrumb") ? `../projects/overview.html?project=${LIVE.project.id}` : null);

        if (target) {
            el.removeAttribute("data-demo-nav");
            el.setAttribute("href", target);
        }
    });
}

function initializeBoardSettingsPage() {
    const loaded = loadStoreState();
    appState.persisted = clone(loaded);
    appState.boardDraft = clone(loaded.board);
    appState.tasksDraft = clone(loaded.tasks);

    if (LIVE) {
        prepareLiveChrome();
    }

    bindEvents();
    refreshAllViews();
}

initializeBoardSettingsPage();
