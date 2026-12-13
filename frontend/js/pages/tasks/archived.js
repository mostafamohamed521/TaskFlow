/**
 * TaskFlow — Archived Tasks page controller (13/13).
 * Renders the archive table, read-only preview and confirmation dialogs.
 * Data lives in the shared task store; shell behavior lives in components/app.
 */

import { isApiMode } from "../../api/client.js";
import {
    state,
    useLiveArchive,
    loadLiveStore,
    loadStoreFromStorage,
    resetStoreData,
    resetFilterState,
    getTaskById,
    getFilteredAndSortedTasks,
    restoreTasksByIds,
    deleteTasksByIds
} from "../../modules/task-store.js";
import { canRestoreTasks, canDeleteTasks, findTasksByIds } from "../../modules/task-validation.js";
import { createSvgIcon } from "../../../components/app/svg-icon.js";
import { showToast } from "../../../components/app/toast.js";
import { createStatusPill } from "../../../components/tasks/task-status-badge.js";

const ITEMS_PER_PAGE = 4;

/* API mode: archived tasks come from the backend (services/api/tasks-archived-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/tasks-archived-live.js") : null;
let LIVE = null;

if (liveApi) {
    useLiveArchive(liveApi.loadArchived);
    LIVE = await loadLiveStore().catch((error) => ({ error }));
}

/**
 * DOM Element References (page-specific only)
 */
const els = {
    dateRangeToggleBtn: document.getElementById("dateRangeToggleBtn"),
    dateRangeLabel: document.getElementById("dateRangeLabel"),
    globalSearchInput: document.getElementById("globalSearchInput"),
    archiveSearchInput: document.getElementById("archiveSearchInput"),
    projectFilterSelect: document.getElementById("projectFilterSelect"),
    archivedByFilterSelect: document.getElementById("archivedByFilterSelect"),
    dateFilterSelect: document.getElementById("dateFilterSelect"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    bulkActionBar: document.getElementById("bulkActionBar"),
    bulkCountText: document.getElementById("bulkCountText"),
    bulkRestoreBtn: document.getElementById("bulkRestoreBtn"),
    bulkDeleteBtn: document.getElementById("bulkDeleteBtn"),
    selectAllCheckbox: document.getElementById("selectAllCheckbox"),
    tableContainer: document.getElementById("tableContainer"),
    archiveTableBody: document.getElementById("archiveTableBody"),
    emptyStateBox: document.getElementById("emptyStateBox"),
    emptyStateTitle: document.getElementById("emptyStateTitle"),
    emptyStateDesc: document.getElementById("emptyStateDesc"),
    emptyStateActionBtn: document.getElementById("emptyStateActionBtn"),
    tableFooter: document.getElementById("tableFooter"),
    paginationSummary: document.getElementById("paginationSummary"),
    paginationControls: document.getElementById("paginationControls"),
    previewContentBody: document.getElementById("previewContentBody"),
    previewEmptyPlaceholder: document.getElementById("previewEmptyPlaceholder"),
    closePreviewBtn: document.getElementById("closePreviewBtn"),
    previewTaskTitle: document.getElementById("previewTaskTitle"),
    previewTaskId: document.getElementById("previewTaskId"),
    previewProject: document.getElementById("previewProject"),
    previewStatusSlot: document.getElementById("previewStatusSlot"),
    previewArchivedBy: document.getElementById("previewArchivedBy"),
    previewArchivedOn: document.getElementById("previewArchivedOn"),
    previewDescription: document.getElementById("previewDescription"),
    previewRestoreBtn: document.getElementById("previewRestoreBtn"),
    previewViewDetailsBtn: document.getElementById("previewViewDetailsBtn"),
    previewPermanentDeleteBtn: document.getElementById("previewPermanentDeleteBtn"),
    permanentDeleteBtnLabel: document.getElementById("permanentDeleteBtnLabel"),
    restoreConfirmDialog: document.getElementById("restoreConfirmDialog"),
    restoreDialogMessage: document.getElementById("restoreDialogMessage"),
    restoreDialogMeta: document.getElementById("restoreDialogMeta"),
    confirmRestoreSubmitBtn: document.getElementById("confirmRestoreSubmitBtn"),
    deleteConfirmDialog: document.getElementById("deleteConfirmDialog"),
    deleteDialogMessage: document.getElementById("deleteDialogMessage"),
    deleteDialogMeta: document.getElementById("deleteDialogMeta"),
    confirmDeleteSubmitBtn: document.getElementById("confirmDeleteSubmitBtn"),
    fullDetailsDialog: document.getElementById("fullDetailsDialog"),
    detailsDialogTitle: document.getElementById("detailsDialogTitle"),
    detailsDialogSubtitle: document.getElementById("detailsDialogSubtitle"),
    fullDetailsBody: document.getElementById("fullDetailsBody"),
    detailsModalRestoreBtn: document.getElementById("detailsModalRestoreBtn")
};

/* ======================================================================
   RENDER FUNCTIONS
   ====================================================================== */
function renderTableAndPagination() {
    const filteredTasks = getFilteredAndSortedTasks();
    const totalCount = filteredTasks.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / ITEMS_PER_PAGE));

    if (state.currentPage > totalPages) {
        state.currentPage = totalPages;
    }

    const startIndex = (state.currentPage - 1) * ITEMS_PER_PAGE;
    const pageTasks = filteredTasks.slice(startIndex, startIndex + ITEMS_PER_PAGE);

    // Toggle empty state vs populated table
    if (totalCount === 0) {
        els.tableContainer.hidden = true;
        els.tableFooter.hidden = true;
        els.emptyStateBox.hidden = false;

        if (state.tasks.length === 0) {
            els.emptyStateTitle.textContent = "Your archive is empty";
            els.emptyStateDesc.textContent = LIVE ? "Tasks you archive appear here until they are restored or deleted." : "All tasks have been restored to active projects or removed from this local demo.";
            els.emptyStateActionBtn.textContent = "Reload Demo Archive";
            els.emptyStateActionBtn.hidden = Boolean(LIVE);
        } else {
            els.emptyStateTitle.textContent = "No archived tasks match your filters";
            els.emptyStateDesc.textContent = "Try adjusting your search keywords or resetting the project, user, and date filters.";
            els.emptyStateActionBtn.textContent = "Reset Filters";
            els.emptyStateActionBtn.hidden = false;
        }

        els.selectAllCheckbox.checked = false;
        updateBulkBar();
        return;
    }

    els.tableContainer.hidden = false;
    els.tableFooter.hidden = false;
    els.emptyStateBox.hidden = true;

    // Clear existing rows safely
    while (els.archiveTableBody.firstChild) {
        els.archiveTableBody.removeChild(els.archiveTableBody.firstChild);
    }

    pageTasks.forEach((task) => {
        const tr = document.createElement("tr");
        tr.className = "archive-row";
        if (task.id === state.selectedTaskId) {
            tr.classList.add("is-selected");
        }
        tr.dataset.taskId = task.id;
        tr.tabIndex = 0;
        tr.setAttribute("aria-selected", task.id === state.selectedTaskId ? "true" : "false");

        // 1. Checkbox cell
        const tdCheck = document.createElement("td");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "tf-checkbox";
        checkbox.checked = state.checkedIds.has(task.id);
        checkbox.setAttribute("aria-label", `Select ${task.title}`);
        checkbox.addEventListener("click", (event) => {
            event.stopPropagation();
        });
        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                state.checkedIds.add(task.id);
            } else {
                state.checkedIds.delete(task.id);
            }
            syncSelectAllCheckbox(pageTasks);
            updateBulkBar();
        });
        tdCheck.appendChild(checkbox);

        // 2. Task Title cell
        const tdTask = document.createElement("td");
        const titleDiv = document.createElement("div");
        titleDiv.className = "task-cell-title";
        titleDiv.textContent = task.title;
        tdTask.appendChild(titleDiv);

        // 3. Project cell
        const tdProject = document.createElement("td");
        const projectWrap = document.createElement("div");
        projectWrap.className = "project-cell";
        projectWrap.appendChild(createSvgIcon([
            { tag: "path", attrs: { d: "M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" } }
        ], 16));
        const projSpan = document.createElement("span");
        projSpan.textContent = task.project;
        projectWrap.appendChild(projSpan);
        tdProject.appendChild(projectWrap);

        // 4. Previous Status cell
        const tdStatus = document.createElement("td");
        tdStatus.appendChild(createStatusPill(task.previousStatus));

        // 5. Archived By cell
        const tdBy = document.createElement("td");
        const byWrap = document.createElement("div");
        byWrap.className = "archived-by-cell";
        const avatar = document.createElement("span");
        avatar.className = `mini-avatar ${task.archivedByAvatarClass}`;
        avatar.textContent = task.archivedByInitials;
        const byName = document.createElement("span");
        byName.textContent = task.archivedBy;
        byWrap.appendChild(avatar);
        byWrap.appendChild(byName);
        tdBy.appendChild(byWrap);

        // 6. Archived On cell
        const tdDate = document.createElement("td");
        tdDate.className = "archived-date-cell";
        tdDate.textContent = task.archivedDateShort;

        // 7. Row Actions cell
        const tdActions = document.createElement("td");
        const actionsGroup = document.createElement("div");
        actionsGroup.className = "row-actions-group";

        const viewBtn = document.createElement("button");
        viewBtn.type = "button";
        viewBtn.className = "row-action-btn";
        viewBtn.setAttribute("aria-label", `Preview ${task.title}`);
        viewBtn.title = "Preview archived task";
        viewBtn.appendChild(createSvgIcon([
            { tag: "path", attrs: { d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" } },
            { tag: "circle", attrs: { cx: "12", cy: "12", r: "3" } }
        ], 16));
        viewBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            selectTaskForPreview(task.id);
        });

        const restoreBtn = document.createElement("button");
        restoreBtn.type = "button";
        restoreBtn.className = "row-action-btn restore-btn";
        restoreBtn.disabled = !canRestoreTasks(state.role);
        restoreBtn.setAttribute("aria-label", `Restore ${task.title}`);
        restoreBtn.title = canRestoreTasks(state.role) ? "Restore task" : "Restore disabled in Viewer mode";
        restoreBtn.appendChild(createSvgIcon([
            { tag: "polyline", attrs: { points: "1 4 1 10 7 10" } },
            { tag: "path", attrs: { d: "M3.51 15a9 9 0 1 0 2.13-9.36L1 10" } }
        ], 15));
        restoreBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            openRestoreDialog([task.id]);
        });

        actionsGroup.appendChild(viewBtn);
        actionsGroup.appendChild(restoreBtn);
        tdActions.appendChild(actionsGroup);

        tr.appendChild(tdCheck);
        tr.appendChild(tdTask);
        tr.appendChild(tdProject);
        tr.appendChild(tdStatus);
        tr.appendChild(tdBy);
        tr.appendChild(tdDate);
        tr.appendChild(tdActions);

        tr.addEventListener("click", () => {
            selectTaskForPreview(task.id);
        });

        tr.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectTaskForPreview(task.id);
            }
        });

        els.archiveTableBody.appendChild(tr);
    });

    // Update Pagination Summary & Page Buttons
    const rangeStart = startIndex + 1;
    const rangeEnd = Math.min(startIndex + ITEMS_PER_PAGE, totalCount);
    els.paginationSummary.textContent = `Showing ${rangeStart}\u2013${rangeEnd} of ${totalCount} archived tasks`;

    renderPaginationButtons(totalPages);
    syncSelectAllCheckbox(pageTasks);
    updateBulkBar();
}

function renderPaginationButtons(totalPages) {
    while (els.paginationControls.firstChild) {
        els.paginationControls.removeChild(els.paginationControls.firstChild);
    }

    // Previous Button
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "page-btn";
    prevBtn.disabled = state.currentPage <= 1;
    prevBtn.setAttribute("aria-label", "Previous page");
    prevBtn.appendChild(createSvgIcon([
        { tag: "polyline", attrs: { points: "15 18 9 12 15 6" } }
    ], 15));
    prevBtn.addEventListener("click", () => {
        if (state.currentPage > 1) {
            state.currentPage -= 1;
            renderTableAndPagination();
        }
    });
    els.paginationControls.appendChild(prevBtn);

    // Numbered Page Buttons
    for (let page = 1; page <= totalPages; page += 1) {
        const pageBtn = document.createElement("button");
        pageBtn.type = "button";
        pageBtn.className = "page-btn";
        if (page === state.currentPage) {
            pageBtn.classList.add("is-active");
            pageBtn.setAttribute("aria-current", "page");
        }
        pageBtn.textContent = String(page);
        pageBtn.setAttribute("aria-label", `Page ${page}`);
        pageBtn.addEventListener("click", () => {
            state.currentPage = page;
            renderTableAndPagination();
        });
        els.paginationControls.appendChild(pageBtn);
    }

    // Next Button
    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "page-btn";
    nextBtn.disabled = state.currentPage >= totalPages;
    nextBtn.setAttribute("aria-label", "Next page");
    nextBtn.appendChild(createSvgIcon([
        { tag: "polyline", attrs: { points: "9 18 15 12 9 6" } }
    ], 15));
    nextBtn.addEventListener("click", () => {
        if (state.currentPage < totalPages) {
            state.currentPage += 1;
            renderTableAndPagination();
        }
    });
    els.paginationControls.appendChild(nextBtn);
}

function syncSelectAllCheckbox(visibleTasks) {
    if (visibleTasks.length === 0) {
        els.selectAllCheckbox.checked = false;
        return;
    }
    const allChecked = visibleTasks.every((task) => state.checkedIds.has(task.id));
    els.selectAllCheckbox.checked = allChecked;
}

function updateBulkBar() {
    const count = state.checkedIds.size;
    if (count === 0) {
        els.bulkActionBar.hidden = true;
        return;
    }

    els.bulkActionBar.hidden = false;
    els.bulkCountText.textContent = `${count} archived ${count === 1 ? "task" : "tasks"} selected`;
    els.bulkRestoreBtn.disabled = !canRestoreTasks(state.role);
    els.bulkDeleteBtn.disabled = !canDeleteTasks(state.role);
}

function renderPreviewPanel() {
    const task = getTaskById(state.selectedTaskId);

    if (!task) {
        els.previewContentBody.hidden = true;
        els.previewEmptyPlaceholder.hidden = false;
        return;
    }

    els.previewContentBody.hidden = false;
    els.previewEmptyPlaceholder.hidden = true;

    els.previewTaskTitle.textContent = task.title;
    els.previewTaskId.textContent = task.key ?? task.id;
    els.previewProject.textContent = task.project;

    while (els.previewStatusSlot.firstChild) {
        els.previewStatusSlot.removeChild(els.previewStatusSlot.firstChild);
    }
    els.previewStatusSlot.appendChild(createStatusPill(task.previousStatus));

    els.previewArchivedBy.textContent = task.archivedBy;
    els.previewArchivedOn.textContent = task.archivedDateFull;
    els.previewDescription.textContent = task.description;

    // Update button permissions
    els.previewRestoreBtn.disabled = !canRestoreTasks(state.role);
    els.previewPermanentDeleteBtn.disabled = !canDeleteTasks(state.role);

    if (canDeleteTasks(state.role)) {
        els.permanentDeleteBtnLabel.textContent = "Delete Permanently (Demo)";
    } else {
        els.permanentDeleteBtnLabel.textContent = "Permanent Delete Restricted by Role";
    }
}

function renderAll() {
    renderTableAndPagination();
    renderPreviewPanel();
}

/* ======================================================================
   USER INTERACTIONS & DIALOG WORKFLOWS
   ====================================================================== */
function selectTaskForPreview(taskId) {
    state.selectedTaskId = taskId;
    renderAll();
}

function openRestoreDialog(taskIds) {
    if (!canRestoreTasks(state.role)) {
        showToast("Viewer role is read-only. Switch to Owner or Member in the bottom-left workspace card.", true);
        return;
    }

    const validTasks = findTasksByIds(state.tasks, taskIds);
    if (validTasks.length === 0) {
        return;
    }

    state.pendingActionIds = validTasks.map((t) => t.id);

    while (els.restoreDialogMeta.firstChild) {
        els.restoreDialogMeta.removeChild(els.restoreDialogMeta.firstChild);
    }

    if (validTasks.length === 1) {
        const task = validTasks[0];
        els.restoreDialogMessage.textContent = `Restore "${task.title}" (${task.key ?? task.id}) back to its original project and status?`;

        const line1 = document.createElement("div");
        line1.textContent = `Target Project: ${task.project}`;
        const line2 = document.createElement("div");
        line2.style.marginTop = "4px";
        line2.textContent = `Restored Column / Status: ${task.previousStatus} (No duplicate ID created)`;

        els.restoreDialogMeta.appendChild(line1);
        els.restoreDialogMeta.appendChild(line2);
    } else {
        els.restoreDialogMessage.textContent = `Restore ${validTasks.length} selected tasks back to their respective projects and Kanban columns?`;
        const summary = document.createElement("div");
        summary.textContent = `Tasks: ${validTasks.map((t) => t.key ?? t.id).join(", ")}`;
        els.restoreDialogMeta.appendChild(summary);
    }

    els.restoreConfirmDialog.showModal();
}

async function executeLive(action, ids, doneMessage) {
    state.isSubmitting = true;
    els.restoreConfirmDialog.close();
    els.deleteConfirmDialog.close();
    state.pendingActionIds = [];

    try {
        await action(ids);
        showToast(doneMessage(ids.length));
    } catch (error) {
        showToast(error?.message || "The change could not be saved.", true);
    }

    try {
        await loadLiveStore();
    } catch (error) {
        showToast(error?.message || "The archive could not be reloaded.", true);
    }

    state.isSubmitting = false;
    renderAll();
}

function executeRestoreConfirmed() {
    if (state.isSubmitting || state.pendingActionIds.length === 0) {
        return;
    }
    if (LIVE) {
        executeLive(liveApi.live.restore, [...state.pendingActionIds], (count) => `Restored ${count} ${count === 1 ? "task" : "tasks"} to their projects.`);
        return;
    }
    state.isSubmitting = true;

    const restoredItems = restoreTasksByIds(state.pendingActionIds);

    els.restoreConfirmDialog.close();
    state.pendingActionIds = [];
    state.isSubmitting = false;

    renderAll();

    if (restoredItems.length === 1) {
        showToast(`Restored ${restoredItems[0].id} to ${restoredItems[0].project} (${restoredItems[0].previousStatus}) \u2014 Local Demo.`);
        return;
    }

    showToast(`Restored ${restoredItems.length} tasks to their active projects \u2014 Local Demo.`);
}

function openDeleteDialog(taskIds) {
    if (!canDeleteTasks(state.role)) {
        showToast("Permanent deletion is restricted to Workspace Owners.", true);
        return;
    }

    const validTasks = findTasksByIds(state.tasks, taskIds);
    if (validTasks.length === 0) {
        return;
    }

    state.pendingActionIds = validTasks.map((t) => t.id);

    while (els.deleteDialogMeta.firstChild) {
        els.deleteDialogMeta.removeChild(els.deleteDialogMeta.firstChild);
    }

    if (validTasks.length === 1) {
        const task = validTasks[0];
        els.deleteDialogMessage.textContent = LIVE ? `Permanently delete "${task.title}" (${task.key ?? task.id})? This cannot be undone.` : `Permanently remove "${task.title}" (${task.key ?? task.id}) from the local demo archive?`;
        const note = document.createElement("div");
        note.textContent = "Note: Frontend demo only — no remote backend database is connected.";
        els.deleteDialogMeta.appendChild(note);
    } else {
        els.deleteDialogMessage.textContent = `Permanently remove ${validTasks.length} archived tasks from this local demo?`;
        const note = document.createElement("div");
        note.textContent = `Selected IDs: ${validTasks.map((t) => t.key ?? t.id).join(", ")}`;
        els.deleteDialogMeta.appendChild(note);
    }

    els.deleteConfirmDialog.showModal();
}

function executeDeleteConfirmed() {
    if (state.isSubmitting || state.pendingActionIds.length === 0) {
        return;
    }
    if (LIVE) {
        executeLive(liveApi.live.remove, [...state.pendingActionIds], (count) => `Deleted ${count} ${count === 1 ? "task" : "tasks"} permanently.`);
        return;
    }
    state.isSubmitting = true;

    const removedCount = deleteTasksByIds(state.pendingActionIds);

    els.deleteConfirmDialog.close();
    state.pendingActionIds = [];
    state.isSubmitting = false;

    renderAll();
    showToast(`Removed ${removedCount} ${removedCount === 1 ? "task" : "tasks"} from local demo archive.`, true);
}

function openFullDetailsModal(taskId) {
    const task = getTaskById(taskId);
    if (!task) {
        return;
    }

    els.detailsDialogTitle.textContent = task.title;
    els.detailsDialogSubtitle.textContent = `${task.key ?? task.id} • ${task.project} • Archived Read-Only Snapshot`;

    while (els.fullDetailsBody.firstChild) {
        els.fullDetailsBody.removeChild(els.fullDetailsBody.firstChild);
    }

    // Metadata summary block
    const summaryGrid = document.createElement("div");
    summaryGrid.className = "dialog-callout";
    summaryGrid.style.marginTop = "0";
    summaryGrid.style.marginBottom = "14px";

    const rows = [
        ["Original Column / Status", `${task.columnName} (${task.previousStatus})`],
        ["Assignee", task.assignee],
        ["Priority", task.priority],
        ["Time Tracked (Ahd Module)", `${task.loggedMinutes}m logged / ${task.estimatedMinutes}m estimated`],
        ["Archived By", `${task.archivedBy} on ${task.archivedDateFull}`]
    ];

    rows.forEach(([label, val], idx) => {
        const row = document.createElement("div");
        if (idx > 0) {
            row.style.marginTop = "6px";
        }
        const strong = document.createElement("strong");
        strong.textContent = `${label}: `;
        const span = document.createElement("span");
        span.textContent = val;
        row.appendChild(strong);
        row.appendChild(span);
        summaryGrid.appendChild(row);
    });

    // Description
    const descHeading = document.createElement("h3");
    descHeading.className = "preview-section-heading";
    descHeading.textContent = "Task Description";

    const descPara = document.createElement("p");
    descPara.style.margin = "0 0 14px 0";
    descPara.textContent = task.description;

    // Labels
    const labelsHeading = document.createElement("h3");
    labelsHeading.className = "preview-section-heading";
    labelsHeading.textContent = "Labels";

    const tagsWrap = document.createElement("div");
    tagsWrap.className = "detail-tags";
    tagsWrap.style.marginBottom = "14px";
    task.labels.forEach((label) => {
        const tag = document.createElement("span");
        tag.className = "detail-tag";
        tag.textContent = label;
        tagsWrap.appendChild(tag);
    });

    // Checklist
    const checkHeading = document.createElement("h3");
    checkHeading.className = "preview-section-heading";
    checkHeading.textContent = `Checklist (${task.checklist.filter((c) => c.done).length}/${task.checklist.length} completed)`;

    const ul = document.createElement("ul");
    ul.className = "detail-checklist";
    task.checklist.forEach((item) => {
        const li = document.createElement("li");
        const mark = document.createElement("span");
        mark.style.fontWeight = "700";
        mark.style.color = item.done ? "#1D6E41" : "#64748B";
        mark.textContent = item.done ? "\u2713" : "\u25CB";
        const text = document.createElement("span");
        text.textContent = item.label;
        li.appendChild(mark);
        li.appendChild(text);
        ul.appendChild(li);
    });

    els.fullDetailsBody.appendChild(summaryGrid);
    els.fullDetailsBody.appendChild(descHeading);
    els.fullDetailsBody.appendChild(descPara);
    els.fullDetailsBody.appendChild(labelsHeading);
    els.fullDetailsBody.appendChild(tagsWrap);
    els.fullDetailsBody.appendChild(checkHeading);
    els.fullDetailsBody.appendChild(ul);

    els.detailsModalRestoreBtn.disabled = !canRestoreTasks(state.role);
    els.detailsModalRestoreBtn.dataset.taskId = task.id;
    els.fullDetailsDialog.showModal();
}

function resetAllFilters(shouldRender = true) {
    resetFilterState();

    els.archiveSearchInput.value = "";
    if (els.globalSearchInput) { els.globalSearchInput.value = ""; }
    els.projectFilterSelect.value = "all";
    els.archivedByFilterSelect.value = "all";
    els.dateFilterSelect.value = "all";
    els.dateRangeLabel.textContent = "Nov 1 \u2013 Nov 12, 2026";

    if (shouldRender) {
        renderTableAndPagination();
    }
}

function resetDemoStore() {
    resetStoreData();
    resetAllFilters(false);
    renderAll();
    showToast("Demo archive restored to initial 12 tasks.");
}

function handleRoleChange(role, roleLabel) {
    state.role = role;
    renderAll();
    showToast(`Switched demo policy to ${roleLabel}.`);
}

/* ======================================================================
   EVENT LISTENERS & INITIALIZATION
   ====================================================================== */
function bindEvents() {
    // Search inputs (synchronized between top bar & filter toolbar)
    els.archiveSearchInput.addEventListener("input", (event) => {
        state.searchQuery = event.target.value;
        if (els.globalSearchInput) { els.globalSearchInput.value = state.searchQuery; }
        state.currentPage = 1;
        renderTableAndPagination();
    });

    els.globalSearchInput?.addEventListener("input", (event) => {
        state.searchQuery = event.target.value;
        els.archiveSearchInput.value = state.searchQuery;
        state.currentPage = 1;
        renderTableAndPagination();
    });

    // Dropdown filters
    els.projectFilterSelect.addEventListener("change", (event) => {
        state.projectFilter = event.target.value;
        state.currentPage = 1;
        renderTableAndPagination();
    });

    els.archivedByFilterSelect.addEventListener("change", (event) => {
        state.archivedByFilter = event.target.value;
        state.currentPage = 1;
        renderTableAndPagination();
    });

    els.dateFilterSelect.addEventListener("change", (event) => {
        state.dateFilter = event.target.value;
        state.currentPage = 1;
        renderTableAndPagination();
    });

    // Header Date Range quick toggle
    els.dateRangeToggleBtn.addEventListener("click", () => {
        if (state.dateFilter === "nov-1-12") {
            state.dateFilter = "all";
            els.dateFilterSelect.value = "all";
            els.dateRangeLabel.textContent = "All Dates (Nov 2026)";
            showToast("Showing all archived dates.");
        } else {
            state.dateFilter = "nov-1-12";
            els.dateFilterSelect.value = "nov-1-12";
            els.dateRangeLabel.textContent = "Nov 1 \u2013 Nov 12, 2026";
            showToast("Filtered archive to Nov 1 \u2013 Nov 12, 2026.");
        }
        state.currentPage = 1;
        renderTableAndPagination();
    });

    // Reset filters & empty state button
    els.resetFiltersBtn.addEventListener("click", () => {
        resetAllFilters(true);
    });

    els.emptyStateActionBtn.addEventListener("click", () => {
        if (state.tasks.length === 0) {
            resetDemoStore();
        } else {
            resetAllFilters(true);
        }
    });

    // Column sorting
    document.querySelectorAll("[data-sort-key]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const key = btn.dataset.sortKey;
            if (state.sortKey === key) {
                state.sortDirection = state.sortDirection === "asc" ? "desc" : "asc";
            } else {
                state.sortKey = key;
                state.sortDirection = key === "archivedTimestamp" ? "desc" : "asc";
            }
            renderTableAndPagination();
        });
    });

    // Select All visible rows
    els.selectAllCheckbox.addEventListener("change", (event) => {
        const filteredTasks = getFilteredAndSortedTasks();
        const startIndex = (state.currentPage - 1) * ITEMS_PER_PAGE;
        const pageTasks = filteredTasks.slice(startIndex, startIndex + ITEMS_PER_PAGE);

        pageTasks.forEach((task) => {
            if (event.target.checked) {
                state.checkedIds.add(task.id);
            } else {
                state.checkedIds.delete(task.id);
            }
        });

        renderTableAndPagination();
    });

    // Bulk action buttons
    els.bulkRestoreBtn.addEventListener("click", () => {
        openRestoreDialog(Array.from(state.checkedIds));
    });

    els.bulkDeleteBtn.addEventListener("click", () => {
        openDeleteDialog(Array.from(state.checkedIds));
    });

    // Preview panel actions
    els.closePreviewBtn.addEventListener("click", () => {
        state.selectedTaskId = null;
        renderAll();
    });

    els.previewRestoreBtn.addEventListener("click", () => {
        if (state.selectedTaskId) {
            openRestoreDialog([state.selectedTaskId]);
        }
    });

    els.previewViewDetailsBtn.addEventListener("click", () => {
        if (state.selectedTaskId) {
            openFullDetailsModal(state.selectedTaskId);
        }
    });

    els.previewPermanentDeleteBtn.addEventListener("click", () => {
        if (state.selectedTaskId) {
            openDeleteDialog([state.selectedTaskId]);
        }
    });

    // Modal confirmations & close handlers
    els.confirmRestoreSubmitBtn.addEventListener("click", executeRestoreConfirmed);
    els.confirmDeleteSubmitBtn.addEventListener("click", executeDeleteConfirmed);

    els.detailsModalRestoreBtn.addEventListener("click", () => {
        const taskId = els.detailsModalRestoreBtn.dataset.taskId;
        els.fullDetailsDialog.close();
        if (taskId) {
            openRestoreDialog([taskId]);
        }
    });

    document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const dialogId = btn.dataset.closeDialog;
            const dialogEl = document.getElementById(dialogId);
            if (dialogEl && dialogEl.open) {
                dialogEl.close();
            }
        });
    });

    // Close dialog when clicking backdrop
    [els.restoreConfirmDialog, els.deleteConfirmDialog, els.fullDetailsDialog].forEach((dialogEl) => {
        dialogEl.addEventListener("click", (event) => {
            if (event.target === dialogEl) {
                dialogEl.close();
            }
        });
    });
}

// Bootstrap Archived Tasks Page
function prepareLiveChrome() {
    const option = (value, label) => Object.assign(document.createElement("option"), { value, textContent: label });
    const projects = [...new Set(state.tasks.map((task) => task.project))];

    els.projectFilterSelect.replaceChildren(option("all", "All Projects"), ...projects.map((name) => option(name, name)));
    /* The API does not record who archived a task or bucket archive dates. */
    els.archivedByFilterSelect.closest("label, div")?.setAttribute("hidden", "");
    els.archivedByFilterSelect.hidden = true;
    els.dateFilterSelect.replaceChildren(option("all", "All Statuses"), ...["Done", "In Review", "To Do", "In Progress", "Cancelled"].map((status) => option(`status-${status}`, `Status: ${status}`)));
    els.dateRangeToggleBtn.hidden = true;
    document.getElementById("resetDemoDataBtn")?.setAttribute("hidden", "");
}

function init() {
    if (LIVE?.error) {
        const box = document.createElement("div");

        box.setAttribute("role", "alert");
        box.style.cssText = "margin:24px;padding:16px 20px;border:1px solid #e5d5d5;border-radius:12px;background:#fff7f7;color:#7a2e2e";
        box.textContent = LIVE.error.message || "The archive could not be loaded.";
        (document.querySelector("main") || document.body).replaceChildren(box);
        return;
    }
    if (LIVE) {
        prepareLiveChrome();
    } else {
        loadStoreFromStorage();
    }
    bindEvents();
    // Sidebar, topbar, menus and search are provided by the shared shell (js/pages/app/ahmed-shell.js).
    renderAll();
}

init();
