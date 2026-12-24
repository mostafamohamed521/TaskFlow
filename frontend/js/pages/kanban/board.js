/**
 * TaskFlow — page script (06-kanban-board).
 */

/* ==========================================================================
   TASKFLOW KANBAN MODULE (ES6 Vanilla JS — Normalized Store + UI Controller)
   ========================================================================== */

import { isApiMode } from "../../api/client.js";
import { escapeHtml as esc } from "../../core/html.js";

/* API mode: projects, members and tasks come from the backend (services/api/kanban-board-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/kanban-board-live.js") : null;
const LIVE = liveApi ? ((await liveApi.loadBoard().catch((error) => ({ error }))) ?? { error: null }) : null;

if (LIVE && !LIVE.store) {
    const box = document.createElement("div");

    box.setAttribute("role", "alert");
    box.style.cssText = "margin:24px;padding:16px 20px;border:1px solid #e5d5d5;border-radius:12px;background:#fff7f7;color:#7a2e2e";
    box.textContent = LIVE.error?.message || "No project found. Create a project first.";
    (document.querySelector("main") || document.body).replaceChildren(box);
    throw new Error("kanban: nothing to show");
}

const STORAGE_KEY = "taskflow_kanban_store_v1";

const TEAM_MEMBERS = {
    AS: { id: "AS", name: "Ahmed Sami", avatarClass: "avatar-as" },
    MK: { id: "MK", name: "Mariam Khaled", avatarClass: "avatar-mk" },
    MR: { id: "MR", name: "Mostafa Rashed", avatarClass: "avatar-mr" }
};

const BOARD_COLUMNS = [
    { id: "todo", title: "To Do" },
    { id: "in_progress", title: "In Progress" },
    { id: "in_review", title: "In Review" },
    { id: "done", title: "Done" }
];

const PROJECTS = {
    "proj-restaurant": { id: "proj-restaurant", name: "Restaurant Website" },
    "proj-banking": { id: "proj-banking", name: "Mobile Banking App" },
    "proj-empty": { id: "proj-empty", name: "Client Portal Onboarding" }
};

if (LIVE) {
    for (const key of Object.keys(TEAM_MEMBERS)) delete TEAM_MEMBERS[key];
    for (const key of Object.keys(PROJECTS)) delete PROJECTS[key];
    LIVE.members.forEach((member) => { TEAM_MEMBERS[member.id] = member; });
    LIVE.projects.forEach((project) => { PROJECTS[project.id] = project; });
}

/**
 * Seed data faithfully matching the approved screenshot for Restaurant Website
 */
function createDefaultSeedState() {
    return {
        schemaVersion: 1,
        activeProjectId: "proj-restaurant",
        viewMode: "board",
        wipLimits: {
            todo: 0,
            in_progress: 4,
            in_review: 3,
            done: 0
        },
        tasks: [
            /* --- TO DO COLUMN (3) --- */
            {
                id: "TASK-142",
                projectId: "proj-restaurant",
                columnId: "todo",
                order: 0,
                title: "Build reservation form",
                description: "Create accessible table booking form with party size, date slot validation, and instant confirmation feedback.",
                priority: "High",
                assigneeIds: ["AS", "MK"],
                dueDate: "2026-11-20",
                labels: [],
                trackedSeconds: 1800,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Design responsive form fields", done: false },
                    { id: "c2", text: "Add date & time slot validation", done: false },
                    { id: "c3", text: "Connect demo submission handler", done: false },
                    { id: "c4", text: "Verify keyboard tab order", done: false }
                ]
            },
            {
                id: "TASK-143",
                projectId: "proj-restaurant",
                columnId: "todo",
                order: 1,
                title: "Optimize menu images",
                description: "Compress hero dish photography into responsive WebP variants with crisp fallback placeholders.",
                priority: "Medium",
                assigneeIds: ["MK"],
                dueDate: "2026-11-21",
                labels: [],
                trackedSeconds: 900,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Export 2x retina dish assets", done: false },
                    { id: "c2", text: "Configure lazy-loading attributes", done: false },
                    { id: "c3", text: "Audit Lighthouse LCP score", done: false }
                ]
            },
            {
                id: "TASK-144",
                projectId: "proj-restaurant",
                columnId: "todo",
                order: 2,
                title: "Prepare handoff checklist",
                description: "Compile final QA checklist and design token documentation for stakeholder sign-off.",
                priority: "Low",
                assigneeIds: ["AS"],
                dueDate: "2026-11-24",
                labels: [],
                trackedSeconds: 0,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Verify typography scale", done: false },
                    { id: "c2", text: "Check mobile breakpoints", done: false },
                    { id: "c3", text: "Export SVG icon sprite", done: false },
                    { id: "c4", text: "Review contrast ratios", done: false },
                    { id: "c5", text: "Share preview link with client", done: false }
                ]
            },

            /* --- IN PROGRESS COLUMN (3) --- */
            {
                id: "TASK-137",
                projectId: "proj-restaurant",
                columnId: "in_progress",
                order: 0,
                title: "Implement responsive navigation",
                description: "Build collapsible mobile drawer navigation with Escape-key dismissal and focus management.",
                priority: "High",
                assigneeIds: ["AS", "MK"],
                dueDate: "2026-11-18",
                labels: [],
                trackedSeconds: 4320,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Desktop header layout & active pill", done: true },
                    { id: "c2", text: "Mobile slide-over drawer", done: true },
                    { id: "c3", text: "Screen reader landmark test", done: false }
                ]
            },
            {
                id: "TASK-138",
                projectId: "proj-restaurant",
                columnId: "in_progress",
                order: 1,
                title: "Integrate contact form",
                description: "Wire inquiry form with inline field validation and accessible status alerts.",
                priority: "Medium",
                assigneeIds: ["MK"],
                dueDate: "2026-11-19",
                labels: [],
                trackedSeconds: 2100,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Build semantic form markup", done: true },
                    { id: "c2", text: "Implement aria-invalid messages", done: false },
                    { id: "c3", text: "Add confirmation toast", done: false }
                ]
            },
            {
                id: "TASK-139",
                projectId: "proj-restaurant",
                columnId: "in_progress",
                order: 2,
                title: "Polish homepage animations",
                description: "Refine subtle entrance transitions while honoring prefers-reduced-motion.",
                priority: "Medium",
                assigneeIds: ["AS"],
                dueDate: "2026-11-21",
                labels: [],
                trackedSeconds: 2700,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Smooth card hover elevation", done: true },
                    { id: "c2", text: "Hero section staggered reveal", done: true },
                    { id: "c3", text: "Verify 60fps mobile scroll", done: false }
                ]
            },

            /* --- IN REVIEW COLUMN (2) --- */
            {
                id: "TASK-140",
                projectId: "proj-restaurant",
                columnId: "in_review",
                order: 0,
                title: "Finalize homepage design",
                description: "Complete visual polish on culinary showcase sections and seasonal menu highlights.",
                priority: "High",
                assigneeIds: ["MK", "AS"],
                dueDate: "2026-11-22",
                labels: ["Design"],
                trackedSeconds: 5400,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Hero typography & CTA hierarchy", done: true },
                    { id: "c2", text: "Chef specials grid alignment", done: true },
                    { id: "c3", text: "Footer hours & location block", done: true },
                    { id: "c4", text: "Stakeholder final approval", done: false }
                ]
            },
            {
                id: "TASK-141",
                projectId: "proj-restaurant",
                columnId: "in_review",
                order: 1,
                title: "Review accessibility fixes",
                description: "Audit WCAG AA color contrast, focus rings, and keyboard shortcuts across interactive widgets.",
                priority: "Medium",
                assigneeIds: ["AS"],
                dueDate: "2026-11-23",
                labels: [],
                trackedSeconds: 3100,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Verify sage focus ring contrast", done: true },
                    { id: "c2", text: "Test keyboard card move menu", done: false }
                ]
            },

            /* --- DONE COLUMN (2) --- */
            {
                id: "TASK-135",
                projectId: "proj-restaurant",
                columnId: "done",
                order: 0,
                title: "Set up project structure",
                description: "Initialize semantic HTML5 architecture, CSS design tokens, and ES module boundaries.",
                priority: "Medium",
                assigneeIds: ["AS"],
                dueDate: "2026-11-16",
                labels: ["Setup"],
                trackedSeconds: 3600,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Configure tokens.css variables", done: true },
                    { id: "c2", text: "Set up responsive grid shell", done: true },
                    { id: "c3", text: "Verify zero console warnings", done: true }
                ]
            },
            {
                id: "TASK-136",
                projectId: "proj-restaurant",
                columnId: "done",
                order: 1,
                title: "Approve sitemap",
                description: "Finalize top-level navigation architecture and reservation user journey.",
                priority: "Low",
                assigneeIds: ["MK"],
                dueDate: "2026-11-17",
                labels: ["Planning"],
                trackedSeconds: 2400,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Map primary user flows", done: true },
                    { id: "c2", text: "Sign off on route hierarchy", done: true }
                ]
            },

            /* --- SECONDARY PROJECT SAMPLE TASKS --- */
            {
                id: "TASK-201",
                projectId: "proj-banking",
                columnId: "todo",
                order: 0,
                title: "Biometric login fallback UI",
                description: "Design PIN entry fallback when FaceID/TouchID is unavailable.",
                priority: "High",
                assigneeIds: ["MK"],
                dueDate: "2026-11-25",
                labels: ["Design"],
                trackedSeconds: 1200,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Create 6-digit PIN keypad", done: true },
                    { id: "c2", text: "Add lockout cooldown state", done: false }
                ]
            },
            {
                id: "TASK-202",
                projectId: "proj-banking",
                columnId: "in_progress",
                order: 0,
                title: "Transfer receipt PDF export",
                description: "Generate clean summary card for instant transfers.",
                priority: "Medium",
                assigneeIds: ["AS", "MK"],
                dueDate: "2026-11-26",
                labels: ["Frontend"],
                trackedSeconds: 2900,
                isTimerRunning: false,
                isArchived: false,
                checklist: [
                    { id: "c1", text: "Format currency & reference ID", done: true },
                    { id: "c2", text: "Test mobile share sheet", done: false }
                ]
            }
        ]
    };
}

/* ==========================================================================
   STATE STORE & PERSISTENCE LAYER
   ========================================================================== */
let store = loadStore();

const filterState = {
    search: "",
    assignee: "all",
    priority: "all",
    label: "all"
};

let activeContextTaskId = null;
let pendingArchiveTaskId = null;
let draggedTaskId = null;
let activeTimerInterval = null;

function loadStore() {
    if (LIVE) {
        return LIVE.store;
    }
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return createDefaultSeedState();
        }

        const parsed = JSON.parse(raw);
        if (!parsed || parsed.schemaVersion !== 1 || !Array.isArray(parsed.tasks)) {
            return createDefaultSeedState();
        }

        return parsed;
    } catch (error) {
        console.warn("TaskFlow store fallback to default seed:", error);
        return createDefaultSeedState();
    }
}

let sync = null;

function saveStore() {
    if (sync) {
        sync.push(store.tasks);
        return;
    }
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (error) {
        showToast("Local storage quota reached; changes kept in session memory.", true);
    }
}

function formatDisplayDate(isoDate) {
    if (!isoDate) {
        return "No date";
    }
    const parts = isoDate.split("-");
    if (parts.length !== 3) {
        return isoDate;
    }
    const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return dateObj.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function formatDuration(totalSeconds) {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

function getProjectTasks() {
    return store.tasks
        .filter((task) => task.projectId === store.activeProjectId && !task.isArchived)
        .sort((a, b) => a.order - b.order);
}

function getFilteredTasks() {
    const query = filterState.search.trim().toLowerCase();

    return getProjectTasks().filter((task) => {
        if (query) {
            const haystack = `${task.title} ${task.id} ${task.description || ""}`.toLowerCase();
            if (!haystack.includes(query)) {
                return false;
            }
        }

        if (filterState.assignee !== "all" && !task.assigneeIds.includes(filterState.assignee)) {
            return false;
        }

        if (filterState.priority !== "all" && task.priority !== filterState.priority) {
            return false;
        }

        if (filterState.label !== "all" && !(task.labels || []).includes(filterState.label)) {
            return false;
        }

        return true;
    });
}

/* ==========================================================================
   SVG ICON BUILDERS (Strictly Crisp Line Icons, Zero Emojis)
   ========================================================================== */
function createColumnHeaderIcon(columnId) {
    if (columnId === "todo") {
        return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1F2937" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/></svg>`;
    }
    if (columnId === "in_progress") {
        return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2E7D32" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10" /><circle cx="12" cy="12" r="9" stroke-opacity="0.22"/></svg>`;
    }
    if (columnId === "in_review") {
        return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C97A2B" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="4 3.5" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>`;
    }
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="#2E7D32" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="8 12.5 10.8 15.2 16.2 9.5" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function createFlagSvg() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`;
}

function createCalendarSvg() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
}

function createChecklistSvg() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><polyline points="8.5 12 11 14.5 16 9.5"/></svg>`;
}

function createGripSvg() {
    return `<svg class="drag-grip-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>`;
}

function createDotsSvg() {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>`;
}

function createHorizontalDotsSvg() {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>`;
}

/* ==========================================================================
   RENDER PIPELINE (Kanban Board + Synchronized List Table)
   ========================================================================== */
function renderApp() {
    const project = PROJECTS[store.activeProjectId] || PROJECTS["proj-restaurant"];
    document.getElementById("project-selector").value = project.id;
    document.querySelector("[data-breadcrumb-project]").textContent = project.name;

    // Update View Switcher state
    const isBoard = store.viewMode === "board";
    const boardGrid = document.getElementById("kanban-board-grid");
    const listSection = document.getElementById("list-view-section");
    const boardBtn = document.getElementById("view-board-btn");
    const listBtn = document.getElementById("view-list-btn");

    boardBtn.classList.toggle("is-active", isBoard);
    boardBtn.setAttribute("aria-pressed", String(isBoard));
    listBtn.classList.toggle("is-active", !isBoard);
    listBtn.setAttribute("aria-pressed", String(!isBoard));

    const projectTasks = getProjectTasks();
    const filteredTasks = getFilteredTasks();
    const emptyBanner = document.getElementById("empty-board-banner");

    if (filteredTasks.length === 0) {
        boardGrid.hidden = true;
        listSection.hidden = true;
        emptyBanner.hidden = false;

        const heading = document.getElementById("empty-board-heading");
        const desc = document.getElementById("empty-board-desc");

        if (projectTasks.length === 0) {
            heading.textContent = `${project.name} has no tasks yet`;
            desc.textContent = "Create your first task to start organizing work across To Do, In Progress, In Review, and Done.";
        } else {
            heading.textContent = "No tasks match your active filters";
            desc.textContent = "Reset search or filter pills to view all tasks on this board.";
        }
        return;
    }

    emptyBanner.hidden = true;
    boardGrid.hidden = !isBoard;
    listSection.hidden = isBoard;

    if (isBoard) {
        renderKanbanColumns(filteredTasks);
    } else {
        renderListTable(filteredTasks);
    }
}

function renderKanbanColumns(filteredTasks) {
    const boardGrid = document.getElementById("kanban-board-grid");
    boardGrid.innerHTML = "";

    BOARD_COLUMNS.forEach((col) => {
        const colTasks = filteredTasks.filter((t) => t.columnId === col.id);
        const totalColCount = getProjectTasks().filter((t) => t.columnId === col.id).length;
        const wipLimit = Number(store.wipLimits[col.id] || 0);
        const isOverWip = wipLimit > 0 && totalColCount > wipLimit;

        const columnEl = document.createElement("article");
        columnEl.className = `kanban-column${isOverWip ? " is-wip-exceeded" : ""}`;
        columnEl.dataset.col = col.id;
        columnEl.setAttribute("aria-label", `${col.title} column, ${colTasks.length} tasks`);

        // Column Header
        const headerEl = document.createElement("header");
        headerEl.className = "column-header";
        headerEl.innerHTML = `
            <div class="column-title-group">
                <span class="column-status-icon">${createColumnHeaderIcon(col.id)}</span>
                <h2 class="column-title">${esc(col.title)}</h2>
                <span class="column-count-badge">${colTasks.length}</span>
                ${wipLimit > 0 ? `<span class="column-wip-tag ${totalColCount >= wipLimit ? "is-warning" : ""}">WIP ${totalColCount}/${wipLimit}</span>` : ""}
            </div>
            <button type="button" class="column-menu-btn" aria-label="Configure ${esc(col.title)} WIP limit" data-col-settings="${esc(col.id)}">
                ${createHorizontalDotsSvg()}
            </button>
        `;

        // + Add Task Button
        const addWrapEl = document.createElement("div");
        addWrapEl.className = "column-add-wrap";
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "btn-column-add";
        addBtn.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            <span>Add Task</span>
        `;
        addBtn.addEventListener("click", () => openCreateTaskModal(col.id));
        addWrapEl.appendChild(addBtn);

        // Cards Container (Drag & Drop Zone)
        const cardsListEl = document.createElement("div");
        cardsListEl.className = "column-cards-list";
        cardsListEl.dataset.dropColumn = col.id;

        setupColumnDropEvents(columnEl, cardsListEl, col.id);

        if (colTasks.length === 0) {
            const emptyCol = document.createElement("div");
            emptyCol.className = "empty-column-state";
            emptyCol.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="4"/>
                    <line x1="12" y1="8" x2="12" y2="16"/>
                    <line x1="8" y1="12" x2="16" y2="12"/>
                </svg>
                <span>No tasks in ${esc(col.title)}.<br>Drag a card here or click Add Task.</span>
            `;
            cardsListEl.appendChild(emptyCol);
        } else {
            colTasks.forEach((task) => {
                cardsListEl.appendChild(buildTaskCardElement(task));
            });
        }

        columnEl.appendChild(headerEl);
        columnEl.appendChild(addWrapEl);
        columnEl.appendChild(cardsListEl);
        boardGrid.appendChild(columnEl);
    });
}

function buildTaskCardElement(task) {
    const card = document.createElement("div");
    card.className = "task-card";
    card.draggable = true;
    card.dataset.taskId = task.id;
    card.setAttribute("role", "article");
    card.setAttribute("aria-label", `${task.key ?? task.id}: ${task.title}`);

    const doneCount = task.checklist.filter((item) => item.done).length;
    const totalCount = task.checklist.length;
    const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

    const priorityClass = `priority-${task.priority.toLowerCase()}`;

    const assigneesHtml = task.assigneeIds
        .map((memberId) => {
            const member = TEAM_MEMBERS[memberId] || { id: memberId, name: memberId, avatarClass: "avatar-as" };
            return `<span class="avatar-chip ${member.avatarClass}" title="${esc(member.name)}">${esc(member.initials ?? member.id)}</span>`;
        })
        .join("");

    const labelsHtml = (task.labels || [])
        .map((lbl) => {
            const cls = ["Design", "Setup", "Planning"].includes(lbl) ? `label-${lbl.toLowerCase()}` : "label-default";
            return `<span class="label-chip ${cls}">${esc(lbl)}</span>`;
        })
        .join("");

    card.innerHTML = `
        <div class="task-card-top">
            <div class="task-card-title-row">
                ${createGripSvg()}
                <button type="button" class="task-card-title-btn" data-open-detail="${esc(task.id)}"></button>
            </div>
            <button type="button" class="task-kebab-btn" aria-label="More actions for ${esc(task.key ?? task.id)}" aria-haspopup="menu" aria-expanded="false" data-kebab-task="${esc(task.id)}">
                ${createDotsSvg()}
            </button>
        </div>

        <div class="task-key">${esc(task.key ?? task.id)}</div>

        <div class="task-meta-row">
            <span class="priority-badge ${priorityClass}">
                ${createFlagSvg()}
                <span>${esc(task.priority)}</span>
            </span>
            <div class="assignee-group" aria-label="Assignees">
                ${assigneesHtml}
            </div>
        </div>

        <div class="task-footer-row">
            <span class="due-date-item">
                ${createCalendarSvg()}
                <span>${formatDisplayDate(task.dueDate)}</span>
            </span>
            <span class="checklist-count-item" aria-label="Checklist progress ${doneCount} of ${totalCount}">
                ${createChecklistSvg()}
                <span>${doneCount}/${totalCount}</span>
            </span>
        </div>

        <div class="checklist-progress-track" aria-hidden="true">
            <div class="checklist-progress-fill" style="width: ${pct}%;"></div>
        </div>

        ${labelsHtml ? `<div class="task-labels-row">${labelsHtml}</div>` : ""}
    `;

    // Safe textContent injection for title to prevent XSS
    card.querySelector("[data-open-detail]").textContent = task.title;

    // Drag & Drop handlers
    card.addEventListener("dragstart", (event) => {
        draggedTaskId = task.id;
        card.classList.add("is-dragging");
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", task.id);
        closeContextMenu();
    });

    card.addEventListener("dragend", () => {
        draggedTaskId = null;
        card.classList.remove("is-dragging");
        document.querySelectorAll(".kanban-column").forEach((col) => col.classList.remove("is-drag-over"));
        document.querySelectorAll(".drop-placeholder").forEach((el) => el.remove());
    });

    // Open quick-view detail modal when clicking card title or body (excluding action buttons)
    card.addEventListener("click", (event) => {
        if (event.target.closest("[data-kebab-task]")) {
            return;
        }
        openTaskDetailDrawer(task.id);
    });

    return card;
}

function renderListTable(filteredTasks) {
    const tbody = document.getElementById("list-view-tbody");
    tbody.innerHTML = "";

    filteredTasks.forEach((task) => {
        const colObj = BOARD_COLUMNS.find((c) => c.id === task.columnId);
        const doneCount = task.checklist.filter((i) => i.done).length;
        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td style="font-weight: 600; color: var(--tf-slate);">${esc(task.key ?? task.id)}</td>
            <td>
                <button type="button" class="task-card-title-btn" data-open-detail="${esc(task.id)}"></button>
            </td>
            <td>
                <label for="list-status-${esc(task.id)}" class="sr-only">Status for ${esc(task.id)}</label>
                <select id="list-status-${esc(task.id)}" class="form-control" style="min-height: 34px; padding: 4px 10px;" data-list-move="${esc(task.id)}">
                    ${BOARD_COLUMNS.map((c) => `<option value="${esc(c.id)}" ${c.id === task.columnId ? "selected" : ""}>${esc(c.title)}</option>`).join("")}
                </select>
            </td>
            <td>
                <span class="priority-badge priority-${task.priority.toLowerCase()}">
                    ${createFlagSvg()}
                    <span>${esc(task.priority)}</span>
                </span>
            </td>
            <td>
                <div class="assignee-group">
                    ${task.assigneeIds.map((id) => `<span class="avatar-chip ${TEAM_MEMBERS[id]?.avatarClass || "avatar-as"}">${esc(TEAM_MEMBERS[id]?.initials ?? id)}</span>`).join("")}
                </div>
            </td>
            <td>${formatDisplayDate(task.dueDate)}</td>
            <td>${doneCount}/${task.checklist.length}</td>
            <td>
                <button type="button" class="btn-outline" style="min-height: 32px; padding: 0 10px; font-size: 12.5px;" data-open-detail="${task.id}">
                    Open
                </button>
            </td>
        `;

        tr.querySelector("[data-open-detail]").textContent = task.title;
        tbody.appendChild(tr);
    });
}

/* ==========================================================================
   DRAG-AND-DROP & WIP LIMIT ENFORCEMENT
   ========================================================================== */
function setupColumnDropEvents(columnEl, cardsListEl, targetColumnId) {
    columnEl.addEventListener("dragover", (event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        columnEl.classList.add("is-drag-over");

        // Show subtle drop placeholder inside column
        if (!cardsListEl.querySelector(".drop-placeholder")) {
            const existingPlaceholders = document.querySelectorAll(".drop-placeholder");
            existingPlaceholders.forEach((p) => p.remove());

            const placeholder = document.createElement("div");
            placeholder.className = "drop-placeholder";
            cardsListEl.appendChild(placeholder);
        }
    });

    columnEl.addEventListener("dragleave", (event) => {
        if (!columnEl.contains(event.relatedTarget)) {
            columnEl.classList.remove("is-drag-over");
            const ph = cardsListEl.querySelector(".drop-placeholder");
            if (ph) {
                ph.remove();
            }
        }
    });

    columnEl.addEventListener("drop", (event) => {
        event.preventDefault();
        columnEl.classList.remove("is-drag-over");
        document.querySelectorAll(".drop-placeholder").forEach((el) => el.remove());

        const taskId = event.dataTransfer.getData("text/plain") || draggedTaskId;
        if (!taskId) {
            return;
        }

        moveTaskToColumn(taskId, targetColumnId);
    });
}

function moveTaskToColumn(taskId, targetColumnId) {
    const task = store.tasks.find((t) => t.id === taskId);
    if (!task) {
        return false;
    }

    if (task.columnId === targetColumnId) {
        return true;
    }

    // Check WIP Limit rule
    const wipLimit = Number(store.wipLimits[targetColumnId] || 0);
    const targetCount = getProjectTasks().filter((t) => t.columnId === targetColumnId).length;
    const targetColObj = BOARD_COLUMNS.find((c) => c.id === targetColumnId);

    if (wipLimit > 0 && targetCount >= wipLimit) {
        showToast(
            `WIP Limit Reached: "${targetColObj.title}" allows max ${wipLimit} tasks. Update limit in Board Settings.`,
            true
        );
        return false;
    }

    task.columnId = targetColumnId;
    task.order = targetCount;
    saveStore();
    renderApp();
    showToast(`Moved ${task.key ?? task.id} to ${targetColObj.title}`);
    return true;
}

/* ==========================================================================
   FLOATING CARD CONTEXT MENU (Move to..., Edit Task, Copy Link, Archive)
   ========================================================================== */
const contextMenuEl = document.getElementById("card-context-menu");
const moveSubmenuEl = document.getElementById("ctx-move-submenu");
const moveToggleBtn = document.getElementById("ctx-move-toggle");

function openContextMenu(taskId, triggerBtn) {
    activeContextTaskId = taskId;
    const task = store.tasks.find((t) => t.id === taskId);
    if (!task) {
        return;
    }

    // Reset submenu closed
    moveSubmenuEl.hidden = true;
    moveToggleBtn.setAttribute("aria-expanded", "false");

    // Highlight current column in move submenu
    moveSubmenuEl.querySelectorAll("[data-move-target]").forEach((btn) => {
        const isCurrent = btn.dataset.moveTarget === task.columnId;
        btn.disabled = isCurrent;
        btn.style.opacity = isCurrent ? "0.45" : "1";
    });

    const rect = triggerBtn.getBoundingClientRect();
    contextMenuEl.hidden = false;

    const menuWidth = 185;
    const leftPos = Math.min(window.innerWidth - menuWidth - 12, Math.max(12, rect.right - menuWidth + 12));
    const topPos = Math.min(window.innerHeight - 220, rect.bottom + 6);

    contextMenuEl.style.left = `${leftPos}px`;
    contextMenuEl.style.top = `${topPos}px`;

    triggerBtn.setAttribute("aria-expanded", "true");
    moveToggleBtn.focus();
}

function closeContextMenu() {
    if (!contextMenuEl.hidden) {
        contextMenuEl.hidden = true;
        moveSubmenuEl.hidden = true;
        document.querySelectorAll("[data-kebab-task]").forEach((btn) => btn.setAttribute("aria-expanded", "false"));
    }
}

moveToggleBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    const isHidden = moveSubmenuEl.hidden;
    moveSubmenuEl.hidden = !isHidden;
    moveToggleBtn.setAttribute("aria-expanded", String(isHidden));
});

moveSubmenuEl.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-move-target]");
    if (!btn || !activeContextTaskId) {
        return;
    }
    const targetCol = btn.dataset.moveTarget;
    const taskId = activeContextTaskId;
    closeContextMenu();
    moveTaskToColumn(taskId, targetCol);
});

document.getElementById("ctx-edit-btn").addEventListener("click", () => {
    const taskId = activeContextTaskId;
    closeContextMenu();
    if (taskId) {
        openEditTaskModal(taskId);
    }
});

document.getElementById("ctx-copy-btn").addEventListener("click", () => {
    const taskId = activeContextTaskId;
    closeContextMenu();
    if (!taskId) {
        return;
    }
    const url = `${window.location.origin}${window.location.pathname}?project=${store.activeProjectId}&task=${taskId}`;
    const tempInput = document.createElement("input");
    tempInput.value = url;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand("copy");
    tempInput.remove();
    showToast(`Copied link for ${taskId} to clipboard`);
});

document.getElementById("ctx-archive-btn").addEventListener("click", () => {
    const taskId = activeContextTaskId;
    closeContextMenu();
    if (!taskId) {
        return;
    }
    const task = store.tasks.find((t) => t.id === taskId);
    if (!task) {
        return;
    }
    pendingArchiveTaskId = taskId;
    document.getElementById("archive-confirm-text").textContent =
        `Archive "${task.key ?? task.id}: ${task.title}"? It will be removed from the active Kanban board.`;
    document.getElementById("archive-confirm-dialog").showModal();
});

document.getElementById("confirm-archive-btn").addEventListener("click", () => {
    if (!pendingArchiveTaskId) {
        return;
    }
    const archivedId = pendingArchiveTaskId;
    const task = store.tasks.find((t) => t.id === archivedId);
    if (task) {
        task.isArchived = true;
        saveStore();
        renderApp();
        showToast(`Archived ${task.key ?? task.id}`, false, () => {
            task.isArchived = false;
            saveStore();
            renderApp();
            showToast(`Restored ${task.key ?? task.id}`);
        });
    }
    pendingArchiveTaskId = null;
    document.getElementById("archive-confirm-dialog").close();
});

/* ==========================================================================
   CREATE & EDIT TASK MODAL (Validation + Focus Management)
   ========================================================================== */
const editorDialog = document.getElementById("task-editor-dialog");
const editorForm = document.getElementById("task-editor-form");

function clearEditorValidation() {
    const titleInput = document.getElementById("editor-title");
    const dateInput = document.getElementById("editor-due-date");
    titleInput.removeAttribute("aria-invalid");
    dateInput.removeAttribute("aria-invalid");
    document.getElementById("editor-title-error").hidden = true;
    document.getElementById("editor-date-error").hidden = true;
}

function openCreateTaskModal(defaultColumnId = "todo") {
    clearEditorValidation();
    document.getElementById("editor-dialog-title").textContent = "Create New Task";
    document.getElementById("editor-submit-btn").textContent = "Create Task";
    document.getElementById("editor-task-id").value = "";
    document.getElementById("editor-title").value = "";
    document.getElementById("editor-description").value = "";
    document.getElementById("editor-column").value = defaultColumnId;
    document.getElementById("editor-priority").value = "Medium";
    document.getElementById("editor-due-date").value = LIVE ? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) : "2026-11-25";
    document.getElementById("editor-label").value = "";

    editorForm.querySelectorAll('input[name="editor-assignees"]').forEach((cb) => {
        cb.checked = LIVE ? cb.value === LIVE.userId : cb.value === "AS";
    });

    editorDialog.showModal();
    document.getElementById("editor-title").focus();
}

async function openEditTaskModal(taskId) {
    const task = store.tasks.find((t) => t.id === taskId);
    if (!task) {
        return;
    }
    if (LIVE) {
        await liveApi.loadDetail(task, sync).catch((error) => showToast(error?.message || "Could not load the task.", true));
    }
    clearEditorValidation();
    document.getElementById("editor-dialog-title").textContent = `Edit ${task.key ?? task.id}`;
    document.getElementById("editor-submit-btn").textContent = "Save Changes";
    document.getElementById("editor-task-id").value = task.id;
    document.getElementById("editor-title").value = task.title;
    document.getElementById("editor-description").value = task.description || "";
    document.getElementById("editor-column").value = task.columnId;
    document.getElementById("editor-priority").value = task.priority;
    document.getElementById("editor-due-date").value = task.dueDate || "2026-11-25";
    document.getElementById("editor-label").value = (task.labels && task.labels[0]) || "";

    editorForm.querySelectorAll('input[name="editor-assignees"]').forEach((cb) => {
        cb.checked = task.assigneeIds.includes(cb.value);
    });

    editorDialog.showModal();
    document.getElementById("editor-title").focus();
}

editorForm.addEventListener("submit", (event) => {
    event.preventDefault();
    clearEditorValidation();

    const titleInput = document.getElementById("editor-title");
    const dateInput = document.getElementById("editor-due-date");
    const titleVal = titleInput.value.trim();
    const dateVal = dateInput.value;

    let firstInvalid = null;

    if (titleVal.length < 3) {
        titleInput.setAttribute("aria-invalid", "true");
        document.getElementById("editor-title-error").hidden = false;
        firstInvalid = titleInput;
    }

    if (!dateVal) {
        dateInput.setAttribute("aria-invalid", "true");
        document.getElementById("editor-date-error").hidden = false;
        if (!firstInvalid) {
            firstInvalid = dateInput;
        }
    }

    if (firstInvalid) {
        firstInvalid.focus();
        return;
    }

    const existingId = document.getElementById("editor-task-id").value;
    const targetCol = document.getElementById("editor-column").value;
    const priorityVal = document.getElementById("editor-priority").value;
    const descVal = document.getElementById("editor-description").value.trim();
    const labelVal = document.getElementById("editor-label").value;
    const selectedAssignees = Array.from(
        editorForm.querySelectorAll('input[name="editor-assignees"]:checked')
    ).map((cb) => cb.value);

    const assignees = selectedAssignees.length > 0 ? selectedAssignees : [LIVE ? LIVE.userId : "AS"];
    const labels = labelVal ? [labelVal] : [];

    if (existingId) {
        const task = store.tasks.find((t) => t.id === existingId);
        if (task) {
            if (task.columnId !== targetCol) {
                const moved = moveTaskToColumn(task.id, targetCol);
                if (!moved) {
                    return;
                }
            }
            task.title = titleVal;
            task.description = descVal;
            task.priority = priorityVal;
            task.dueDate = dateVal;
            task.assigneeIds = assignees;
            task.labels = labels;
            saveStore();
            renderApp();
            editorDialog.close();
            showToast(`Updated ${task.key ?? task.id}`);
        }
    } else {
        // Check WIP limit before creating into target column
        const wipLimit = Number(store.wipLimits[targetCol] || 0);
        const currentCount = getProjectTasks().filter((t) => t.columnId === targetCol).length;
        if (wipLimit > 0 && currentCount >= wipLimit) {
            const colName = BOARD_COLUMNS.find((c) => c.id === targetCol)?.title || targetCol;
            showToast(`Cannot add task: "${colName}" reached WIP limit (${wipLimit}).`, true);
            return;
        }

        const maxNum = store.tasks.reduce((max, t) => {
            const num = parseInt(t.id.replace("TASK-", ""), 10);
            return Number.isFinite(num) && num > max ? num : max;
        }, 144);

        const newTask = {
            id: LIVE ? `local-${Date.now()}` : `TASK-${maxNum + 1}`,
            key: LIVE ? "NEW" : undefined,
            detailLoaded: LIVE ? true : undefined,
            projectId: store.activeProjectId,
            columnId: targetCol,
            order: currentCount,
            title: titleVal,
            description: LIVE ? descVal : (descVal || "Added via Kanban board quick-create."),
            priority: priorityVal,
            assigneeIds: assignees,
            dueDate: dateVal,
            labels,
            trackedSeconds: 0,
            isTimerRunning: false,
            isArchived: false,
            checklist: LIVE ? [] : [
                { id: "c1", text: "Define initial requirements", done: false },
                { id: "c2", text: "Complete QA verification", done: false }
            ]
        };

        store.tasks.push(newTask);
        saveStore();
        renderApp();
        editorDialog.close();
        showToast(`Created ${newTask.key ?? newTask.id}`);
    }
});

/* ==========================================================================
   TASK QUICK-VIEW & DETAILS DRAWER (<dialog>)
   Includes Interactive Checklist + Ahd Time Tracking Slot
   ========================================================================== */
const detailDialog = document.getElementById("task-detail-dialog");
let currentDetailTaskId = null;

async function openTaskDetailDrawer(taskId) {
    const task = store.tasks.find((t) => t.id === taskId);
    if (!task) {
        return;
    }
    if (LIVE) {
        await liveApi.loadDetail(task, sync).catch((error) => showToast(error?.message || "Could not load the task.", true));
    }
    currentDetailTaskId = taskId;
    document.getElementById("detail-task-key").textContent = `${task.key ?? task.id} • ${PROJECTS[task.projectId]?.name || ""}`;
    document.getElementById("detail-dialog-title").textContent = task.title;

    renderDetailBody(task);
    detailDialog.showModal();
}

function renderDetailBody(task) {
    const bodyEl = document.getElementById("detail-dialog-body");
    const doneCount = task.checklist.filter((i) => i.done).length;

    bodyEl.innerHTML = `
        <div class="form-row-2">
            <div class="form-field">
                <label for="detail-status-select">Workflow Status</label>
                <select id="detail-status-select" class="form-control">
                    ${BOARD_COLUMNS.map((c) => `<option value="${esc(c.id)}" ${c.id === task.columnId ? "selected" : ""}>${esc(c.title)}</option>`).join("")}
                </select>
            </div>
            <div class="form-field">
                <label for="detail-priority-select">Priority</label>
                <select id="detail-priority-select" class="form-control">
                    <option value="High" ${task.priority === "High" ? "selected" : ""}>High</option>
                    <option value="Medium" ${task.priority === "Medium" ? "selected" : ""}>Medium</option>
                    <option value="Low" ${task.priority === "Low" ? "selected" : ""}>Low</option>
                </select>
            </div>
        </div>

        <div class="form-field">
            <span class="field-legend">Description</span>
            <p id="detail-desc-text" style="margin: 0; color: var(--tf-charcoal); font-size: 13.5px;"></p>
        </div>

        <!-- Ahd's Time Tracking Integration Component Slot -->
        <div class="time-slot-card"${LIVE ? " hidden" : ""}>
            <div class="time-slot-meta">
                <span class="time-slot-label">Time Tracking Slot (Demo Timer)</span>
                <span class="time-slot-value" id="detail-timer-display">${formatDuration(task.trackedSeconds || 0)}</span>
            </div>
            <button type="button" class="btn-create-task" id="detail-timer-toggle" style="min-height: 36px; padding: 0 14px;">
                ${task.isTimerRunning ? "Pause Timer" : "Start Timer"}
            </button>
        </div>

        <!-- Interactive Subtask Checklist -->
        <div class="checklist-box">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <strong style="font-size: 13.5px; color: var(--tf-heading);">Subtask Checklist</strong>
                <span style="font-size: 12px; font-weight: 600; color: var(--tf-sage-primary);">${doneCount} of ${task.checklist.length} completed</span>
            </div>
            <div id="detail-checklist-items"></div>
        </div>
    `;

    bodyEl.querySelector("#detail-desc-text").textContent = task.description || "No description provided.";

    // Render checklist items safely
    const listContainer = bodyEl.querySelector("#detail-checklist-items");
    task.checklist.forEach((item, idx) => {
        const row = document.createElement("label");
        row.className = `checklist-item-row${item.done ? " is-checked" : ""}`;
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = item.done;
        cb.addEventListener("change", () => {
            task.checklist[idx].done = cb.checked;
            saveStore();
            renderDetailBody(task);
            renderApp();
        });

        const span = document.createElement("span");
        span.textContent = item.text;

        row.appendChild(cb);
        row.appendChild(span);
        listContainer.appendChild(row);
    });

    // Status & Priority live updates inside Drawer
    bodyEl.querySelector("#detail-status-select").addEventListener("change", (e) => {
        const moved = moveTaskToColumn(task.id, e.target.value);
        if (!moved) {
            e.target.value = task.columnId;
        }
    });

    bodyEl.querySelector("#detail-priority-select").addEventListener("change", (e) => {
        task.priority = e.target.value;
        saveStore();
        renderApp();
        showToast(`Updated ${task.key ?? task.id} priority to ${task.priority}`);
    });

    // Timer Start/Pause Toggle
    bodyEl.querySelector("#detail-timer-toggle").addEventListener("click", () => {
        if (LIVE) {
            return;
        }
        task.isTimerRunning = !task.isTimerRunning;
        saveStore();
        syncTimerLoop();
        renderDetailBody(task);
    });
}

function syncTimerLoop() {
    if (activeTimerInterval) {
        clearInterval(activeTimerInterval);
        activeTimerInterval = null;
    }
    const runningTask = store.tasks.find((t) => t.isTimerRunning);
    if (!runningTask) {
        return;
    }
    activeTimerInterval = setInterval(() => {
        runningTask.trackedSeconds = (runningTask.trackedSeconds || 0) + 1;
        saveStore();
        const timerEl = document.getElementById("detail-timer-display");
        if (timerEl && currentDetailTaskId === runningTask.id) {
            timerEl.textContent = formatDuration(runningTask.trackedSeconds);
        }
    }, 1000);
}

document.getElementById("detail-edit-btn").addEventListener("click", () => {
    if (!currentDetailTaskId) {
        return;
    }
    const id = currentDetailTaskId;
    detailDialog.close();
    openEditTaskModal(id);
});

/* ==========================================================================
   BOARD SETTINGS DIALOG
   ========================================================================== */
const settingsDialog = document.getElementById("board-settings-dialog");

function openBoardSettings() {
    document.getElementById("wip-todo").value = store.wipLimits.todo || 0;
    document.getElementById("wip-in_progress").value = store.wipLimits.in_progress || 0;
    document.getElementById("wip-in_review").value = store.wipLimits.in_review || 0;
    document.getElementById("wip-done").value = store.wipLimits.done || 0;
    settingsDialog.showModal();
}

document.getElementById("board-settings-btn").addEventListener("click", openBoardSettings);

document.getElementById("board-settings-form").addEventListener("submit", (event) => {
    event.preventDefault();
    store.wipLimits = {
        todo: Math.max(0, Number(document.getElementById("wip-todo").value) || 0),
        in_progress: Math.max(0, Number(document.getElementById("wip-in_progress").value) || 0),
        in_review: Math.max(0, Number(document.getElementById("wip-in_review").value) || 0),
        done: Math.max(0, Number(document.getElementById("wip-done").value) || 0)
    };
    if (LIVE) {
        liveApi.saveWipLimits(store.activeProjectId, store.wipLimits).then(
            () => showToast("Saved WIP limits"),
            (error) => showToast(error?.message || "WIP limits could not be saved.", true)
        );
    } else {
        saveStore();
    }
    renderApp();
    settingsDialog.close();
    if (!LIVE) {
        showToast("Saved WIP limits locally");
    }
});

if (LIVE) {
    document.getElementById("reset-demo-store-btn")?.toggleAttribute("hidden", true);
}

document.getElementById("reset-demo-store-btn").addEventListener("click", () => {
    store = createDefaultSeedState();
    saveStore();
    renderApp();
    settingsDialog.close();
    showToast("Restored default Restaurant Website demo board");
});

/* ==========================================================================
   TOAST FEEDBACK BANNER
   ========================================================================== */
function showToast(message, isWarning = false, undoCallback = null) {
    const region = document.getElementById("toast-region");
    const toast = document.createElement("div");
    toast.className = `toast-item${isWarning ? " is-warning" : ""}`;

    const msgSpan = document.createElement("span");
    msgSpan.textContent = message;
    toast.appendChild(msgSpan);

    if (typeof undoCallback === "function") {
        const undoBtn = document.createElement("button");
        undoBtn.type = "button";
        undoBtn.className = "toast-undo-btn";
        undoBtn.textContent = "Undo";
        undoBtn.addEventListener("click", () => {
            toast.remove();
            undoCallback();
        });
        toast.appendChild(undoBtn);
    }

    region.appendChild(toast);
    setTimeout(() => {
        if (toast.parentNode) {
            toast.remove();
        }
    }, 4200);
}

/* ==========================================================================
   EVENT DELEGATION & SHELL CONTROLS
   ========================================================================== */
function initializeEvents() {
    // Project Switcher
    document.getElementById("project-selector").addEventListener("change", (e) => {
        store.activeProjectId = e.target.value;
        if (LIVE) {
            liveApi.loadWipLimits(store.activeProjectId).then((limits) => { store.wipLimits = limits; renderApp(); });
        }
        saveStore();
        renderApp();
    });

    // View Mode Switcher (Board vs List)
    document.getElementById("view-board-btn").addEventListener("click", () => {
        store.viewMode = "board";
        saveStore();
        renderApp();
    });

    document.getElementById("view-list-btn").addEventListener("click", () => {
        store.viewMode = "list";
        saveStore();
        renderApp();
    });

    // Filter Controls
    const syncSearch = (val) => {
        filterState.search = val;
        document.getElementById("filter-search-input").value = val;
        document.getElementById("global-search-input").value = val;
        renderApp();
    };

    document.getElementById("filter-search-input").addEventListener("input", (e) => syncSearch(e.target.value));
    document.getElementById("global-search-input")?.addEventListener("input", (e) => syncSearch(e.target.value));

    document.getElementById("filter-assignee").addEventListener("change", (e) => {
        filterState.assignee = e.target.value;
        renderApp();
    });

    document.getElementById("filter-priority").addEventListener("change", (e) => {
        filterState.priority = e.target.value;
        renderApp();
    });

    document.getElementById("filter-label").addEventListener("change", (e) => {
        filterState.label = e.target.value;
        renderApp();
    });

    const resetAllFilters = () => {
        filterState.search = "";
        filterState.assignee = "all";
        filterState.priority = "all";
        filterState.label = "all";
        document.getElementById("filter-search-input").value = "";
        const legacySearch = document.getElementById("global-search-input"); if (legacySearch) { legacySearch.value = ""; }
        document.getElementById("filter-assignee").value = "all";
        document.getElementById("filter-priority").value = "all";
        document.getElementById("filter-label").value = "all";
        renderApp();
    };

    document.getElementById("reset-filters-btn").addEventListener("click", resetAllFilters);
    document.getElementById("empty-reset-btn").addEventListener("click", resetAllFilters);

    // Create Task triggers
    document.getElementById("create-task-btn").addEventListener("click", () => openCreateTaskModal("todo"));
    document.getElementById("empty-create-btn").addEventListener("click", () => openCreateTaskModal("todo"));

    // Delegated clicks for card kebab menus, column settings dots, and list view open buttons
    document.addEventListener("click", (event) => {
        const kebabBtn = event.target.closest("[data-kebab-task]");
        if (kebabBtn) {
            event.stopPropagation();
            const taskId = kebabBtn.dataset.kebabTask;
            if (!contextMenuEl.hidden && activeContextTaskId === taskId) {
                closeContextMenu();
            } else {
                openContextMenu(taskId, kebabBtn);
            }
            return;
        }

        const colSettingsBtn = event.target.closest("[data-col-settings]");
        if (colSettingsBtn) {
            openBoardSettings();
            return;
        }

        const openDetailBtn = event.target.closest("#list-view-section [data-open-detail]");
        if (openDetailBtn) {
            openTaskDetailDrawer(openDetailBtn.dataset.openDetail);
            return;
        }

        if (!event.target.closest("#card-context-menu")) {
            closeContextMenu();
        }

        // Close topbar popovers if clicked outside
        if (!event.target.closest(".topbar-right")) {
            document.getElementById("notif-popover")?.toggleAttribute("hidden", true);
            document.getElementById("profile-popover")?.toggleAttribute("hidden", true);
        }

        if (!event.target.closest(".workspace-switcher-wrap")) {
            document.getElementById("workspace-popover")?.toggleAttribute("hidden", true);
        }
    });

    // List view inline status dropdown change
    document.getElementById("list-view-tbody").addEventListener("change", (event) => {
        const select = event.target.closest("[data-list-move]");
        if (!select) {
            return;
        }
        const moved = moveTaskToColumn(select.dataset.listMove, select.value);
        if (!moved) {
            renderApp();
        }
    });

    // Close dialog buttons
    document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const dialog = document.getElementById(btn.dataset.closeDialog);
            if (dialog) {
                dialog.close();
            }
        });
    });

    // Escape key handling for floating menus
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeContextMenu();
            document.getElementById("notif-popover")?.toggleAttribute("hidden", true);
            document.getElementById("profile-popover")?.toggleAttribute("hidden", true);
            document.getElementById("workspace-popover")?.toggleAttribute("hidden", true);
            closeMobileSidebar();
        }
    });

    // Topbar Notifications & Profile Popovers
    document.getElementById("notif-toggle-btn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const pop = document.getElementById("notif-popover");
        document.getElementById("profile-popover")?.toggleAttribute("hidden", true);
        pop.hidden = !pop.hidden;
    });

    document.getElementById("profile-toggle-btn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const pop = document.getElementById("profile-popover");
        document.getElementById("notif-popover")?.toggleAttribute("hidden", true);
        pop.hidden = !pop.hidden;
    });

    // Sidebar Workspace Switcher
    const wsBtn = document.getElementById("workspace-switcher-btn");
    const wsPop = document.getElementById("workspace-popover");
    wsBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        const nextHidden = !wsPop.hidden;
        wsPop.hidden = nextHidden;
        wsBtn.setAttribute("aria-expanded", String(!nextHidden));
    });

    wsPop?.addEventListener("click", (e) => {
        const option = e.target.closest("[data-ws-name]");
        if (!option) {
            return;
        }
        document.querySelector("[data-ws-current-name]").textContent = option.dataset.wsName;
        document.querySelector("[data-ws-current-plan]").textContent = option.dataset.wsPlan;
        wsPop.querySelectorAll("[role='option']").forEach((el) => el.setAttribute("aria-selected", "false"));
        option.setAttribute("aria-selected", "true");
        wsPop.hidden = true;
        wsBtn.setAttribute("aria-expanded", "false");
        showToast(`Switched workspace to ${option.dataset.wsName}`);
    });

    // Sidebar Navigation demo feedback
    document.querySelectorAll("[data-nav-route]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const route = btn.dataset.navRoute;
            closeMobileSidebar();
            if (route === "Tasks") {
                showToast("Already viewing Tasks — Kanban Board");
            } else {
                showToast(`Navigation demo: "${route}" route is linked in the shared App Shell.`);
            }
        });
    });

    // Mobile Sidebar Drawer Controls
    const sidebar = document.getElementById("app-sidebar");
    const backdrop = document.getElementById("sidebar-backdrop") || document.querySelector("[data-sidebar-backdrop]");
    const mobileBtn = document.getElementById("mobile-menu-btn");

    function closeMobileSidebar() {
        sidebar?.classList.remove("is-open");
        if (backdrop) { backdrop.hidden = true; }
        mobileBtn?.setAttribute("aria-expanded", "false");
    }

    mobileBtn?.addEventListener("click", () => {
        const isOpen = sidebar?.classList.toggle("is-open");
        if (backdrop) { backdrop.hidden = !isOpen; }
        mobileBtn?.setAttribute("aria-expanded", String(isOpen));
    });

    backdrop?.addEventListener("click", closeMobileSidebar);
}

function prepareLiveChrome() {
    const option = (value, label) => Object.assign(document.createElement("option"), { value, textContent: label });

    document.getElementById("project-selector").replaceChildren(...LIVE.projects.map((project) => option(project.id, project.name)));
    document.getElementById("filter-assignee").replaceChildren(option("all", "Assignee: All"), ...LIVE.members.map((member) => option(member.id, `Assignee: ${member.initials} (${member.name})`)));
    document.getElementById("filter-priority").append(option("Urgent", "Priority: Urgent"));
    document.getElementById("editor-priority").append(option("Urgent", "Urgent"));

    /* Labels have no backend endpoint. */
    document.getElementById("filter-label").closest(".filter-pill-select")?.setAttribute("hidden", "");
    document.getElementById("editor-label").closest(".form-field")?.setAttribute("hidden", "");

    const row = document.querySelector('input[name="editor-assignees"]').closest(".checkbox-pills-row");

    row.replaceChildren(...LIVE.members.map((member) => {
        const label = document.createElement("label");
        const box = Object.assign(document.createElement("input"), { type: "checkbox", name: "editor-assignees", value: member.id });
        const text = document.createElement("span");

        label.className = "checkbox-pill";
        text.textContent = `${member.initials} \u2014 ${member.name}`;
        label.append(box, text);

        return label;
    }));
}

if (LIVE) {
    prepareLiveChrome();
    sync = liveApi.createBoardSync({
        onIdChange: () => renderApp(),
        onSynced: () => renderApp(),
        onError: async (error) => {
            showToast(error?.message || "The change could not be saved. Reloading the board.", true);

            const fresh = await liveApi.loadBoard().catch(() => null);

            if (fresh?.store) {
                store.tasks = fresh.store.tasks;
                sync.reset(store.tasks);
                renderApp();
            }
        }
    });
    sync.reset(store.tasks);
}

// Boot Application
initializeEvents();
renderApp();
syncTimerLoop();
