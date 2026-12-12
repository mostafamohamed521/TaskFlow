/**
 * TaskFlow — page script (01-all-tasks).
 */

/**
 * TaskFlow All Tasks ES6 Module
 * Architecture:
 *  - Foundation Reference Data (Workspaces, Ahmed's Projects, Team Members)
 *  - Normalized Task Store with Versioned localStorage Demo Persistence
 *  - Filtering, Sorting, Pagination & Saved Views Selectors
 *  - Safe DOM Construction (Zero innerHTML for untrusted user strings)
 */

import { isApiMode } from "../../api/client.js";

/* API mode: the tasks, projects and people come from the server (see services/api/tasks-index-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/tasks-index-live.js") : null;
const LIVE = liveApi ? await liveApi.loadTasksIndexData() : null;

const STORAGE_KEY = "taskflow_all_tasks_store_v1";

let WORKSPACES = [
    { id: "ws-1", name: "My Creative Studio", role: "Freelancer" },
    { id: "ws-2", name: "Globiq Product Team", role: "Lead Designer" },
    { id: "ws-3", name: "DeltaGuard Security", role: "Contractor" }
];

let PROJECTS = [
    { id: "proj-1", name: "Restaurant Website" },
    { id: "proj-2", name: "Globiq MVP" },
    { id: "proj-3", name: "DeltaGuard" },
    { id: "proj-4", name: "Menu Design" },
    { id: "proj-5", name: "ResistMap Platform" }
];

let MEMBERS = [
    { id: "u-ar", initials: "AR", name: "Alaa Rami", bg: "#E6F4EC", color: "#123B31" },
    { id: "u-mt", initials: "MT", name: "Mostafa Tarek", bg: "#F5EFE6", color: "#1F2937" },
    { id: "u-dn", initials: "DN", name: "Dina Nabil", bg: "#E6F4EC", color: "#0D2C26" },
    { id: "u-ol", initials: "OL", name: "Omar Lotfy", bg: "#F5EFE6", color: "#C96F4A" },
    { id: "u-jm", initials: "JM", name: "Jana Mahmoud", bg: "#E6F4EC", color: "#4CAF7B" },
    { id: "u-sr", initials: "SR", name: "Salma Reda", bg: "#F5EFE6", color: "#64748B" }
];

if (LIVE) {
    WORKSPACES = LIVE.workspaces;
    PROJECTS = LIVE.projects;
    MEMBERS = LIVE.members;
}

const PRIORITY_WEIGHT = {
    "Urgent": 4,
    "High": 3,
    "Medium": 2,
    "Low": 1
};

const STATUS_COLUMNS = ["To Do", "In Progress", "In Review", "Done"];

function createSubtasks(doneCount, totalCount) {
    const labels = [
        "Audit responsive breakpoints",
        "Verify brand typography & tokens",
        "Review stakeholder notes",
        "Prepare production assets",
        "QA interactive states",
        "Final sign-off checklist"
    ];
    const items = [];
    for (let i = 0; i < totalCount; i += 1) {
        items.push({
            id: `st-${i + 1}`,
            title: labels[i % labels.length],
            done: i < doneCount
        });
    }
    return items;
}

const SEED_TASKS = [
    {
        id: "task-101",
        title: "Finalize homepage design",
        description: "Complete hero typography hierarchy, seasonal menu highlights, and reservation CTA spacing for desktop and mobile.",
        projectId: "proj-1",
        status: "In Review",
        priority: "High",
        assigneeIds: ["u-ar", "u-mt"],
        dueDate: "2026-11-12",
        subtasks: createSubtasks(3, 4),
        trackedMinutes: 145,
        comments: [
            { author: "Mostafa Tarek", time: "2 hours ago", text: "Hero section contrast and sage button states look crisp on 1440px." }
        ],
        createdAt: "2026-10-25T10:00:00Z",
        updatedAt: "2026-11-04T15:30:00Z",
        isArchived: false
    },
    {
        id: "task-102",
        title: "Update menu section content",
        description: "Replace placeholder dish descriptions with approved chef tasting notes and dietary filter tags.",
        projectId: "proj-1",
        status: "In Progress",
        priority: "Medium",
        assigneeIds: ["u-dn"],
        dueDate: "2026-11-14",
        subtasks: createSubtasks(2, 5),
        trackedMinutes: 80,
        comments: [],
        createdAt: "2026-10-26T09:15:00Z",
        updatedAt: "2026-11-04T11:20:00Z",
        isArchived: false
    },
    {
        id: "task-103",
        title: "Prepare assets for client review",
        description: "Export SVG icon sprites, interactive prototype links, and stakeholder walkthrough deck.",
        projectId: "proj-2",
        status: "To Do",
        priority: "High",
        assigneeIds: ["u-ol", "u-jm"],
        dueDate: "2026-11-17",
        subtasks: createSubtasks(0, 3),
        trackedMinutes: 0,
        comments: [],
        createdAt: "2026-10-27T14:00:00Z",
        updatedAt: "2026-11-02T09:45:00Z",
        isArchived: false
    },
    {
        id: "task-104",
        title: "Implement feedback from V1",
        description: "Refine audit log filter pills and tighten table density based on security team usability session.",
        projectId: "proj-3",
        status: "In Progress",
        priority: "Medium",
        assigneeIds: ["u-sr"],
        dueDate: "2026-11-18",
        subtasks: createSubtasks(4, 6),
        trackedMinutes: 210,
        comments: [],
        createdAt: "2026-10-28T08:30:00Z",
        updatedAt: "2026-11-04T16:10:00Z",
        isArchived: false
    },
    {
        id: "task-105",
        title: "Create delivery package (V2)",
        description: "Bundle compressed web fonts, structured CSS tokens, and deployment handoff notes.",
        projectId: "proj-1",
        status: "To Do",
        priority: "Low",
        assigneeIds: ["u-ar"],
        dueDate: "2026-11-20",
        subtasks: createSubtasks(0, 2),
        trackedMinutes: 15,
        comments: [],
        createdAt: "2026-10-29T12:00:00Z",
        updatedAt: "2026-11-01T14:00:00Z",
        isArchived: false
    },
    {
        id: "task-106",
        title: "Design brand asset variants",
        description: "Create dark-forest and warm-cream lockups for print menus, table tents, and social headers.",
        projectId: "proj-4",
        status: "In Review",
        priority: "High",
        assigneeIds: ["u-mt", "u-dn"],
        dueDate: "2026-11-21",
        subtasks: createSubtasks(5, 5),
        trackedMinutes: 190,
        comments: [],
        createdAt: "2026-10-30T11:00:00Z",
        updatedAt: "2026-11-04T17:00:00Z",
        isArchived: false
    },
    {
        id: "task-107",
        title: "Set up client review access",
        description: "Configure scoped read-only client portal preview permissions with Eman's approval workflow.",
        projectId: "proj-2",
        status: "Done",
        priority: "Medium",
        assigneeIds: ["u-jm"],
        dueDate: "2026-11-08",
        subtasks: createSubtasks(3, 3),
        trackedMinutes: 60,
        comments: [],
        createdAt: "2026-10-20T10:00:00Z",
        updatedAt: "2026-11-03T13:15:00Z",
        isArchived: false
    },
    {
        id: "task-108",
        title: "Organize project files & versions",
        description: "Archive deprecated wireframes and tag v1.4 component library release.",
        projectId: "proj-5",
        status: "Done",
        priority: "Low",
        assigneeIds: ["u-ol"],
        dueDate: "2026-11-06",
        subtasks: createSubtasks(4, 4),
        trackedMinutes: 45,
        comments: [],
        createdAt: "2026-10-19T16:20:00Z",
        updatedAt: "2026-11-02T18:00:00Z",
        isArchived: false
    },
    {
        id: "task-109",
        title: "Audit mobile reservation drawer",
        description: "Ensure 44px touch targets and keyboard focus trapping across iOS Safari and Chrome.",
        projectId: "proj-1",
        status: "In Progress",
        priority: "High",
        assigneeIds: ["u-ar", "u-sr"],
        dueDate: "2026-11-22",
        subtasks: createSubtasks(2, 4),
        trackedMinutes: 95,
        comments: [],
        createdAt: "2026-11-01T09:00:00Z",
        updatedAt: "2026-11-04T10:00:00Z",
        isArchived: false
    },
    {
        id: "task-110",
        title: "Configure role-based workspace invites",
        description: "Verify member invitation states and workspace switcher badges.",
        projectId: "proj-2",
        status: "To Do",
        priority: "Medium",
        assigneeIds: ["u-mt"],
        dueDate: "2026-11-23",
        subtasks: createSubtasks(1, 3),
        trackedMinutes: 30,
        comments: [],
        createdAt: "2026-11-01T11:30:00Z",
        updatedAt: "2026-11-03T14:20:00Z",
        isArchived: false
    },
    {
        id: "task-111",
        title: "Threat telemetry chart color contrast",
        description: "Align status severity badges with WCAG AA contrast thresholds.",
        projectId: "proj-3",
        status: "In Review",
        priority: "Urgent",
        assigneeIds: ["u-sr", "u-ol"],
        dueDate: "2026-11-24",
        subtasks: createSubtasks(3, 3),
        trackedMinutes: 125,
        comments: [],
        createdAt: "2026-11-02T08:00:00Z",
        updatedAt: "2026-11-04T12:40:00Z",
        isArchived: false
    },
    {
        id: "task-112",
        title: "Print-ready CMYK bleed verification",
        description: "Check 3mm bleed margins on trifold takeout menu layouts.",
        projectId: "proj-4",
        status: "Done",
        priority: "Medium",
        assigneeIds: ["u-dn"],
        dueDate: "2026-11-25",
        subtasks: createSubtasks(2, 2),
        trackedMinutes: 50,
        comments: [],
        createdAt: "2026-11-02T10:15:00Z",
        updatedAt: "2026-11-04T09:10:00Z",
        isArchived: false
    },
    {
        id: "task-113",
        title: "Map layer legend keyboard navigation",
        description: "Add arrow-key support and visible focus outlines for dataset toggles.",
        projectId: "proj-5",
        status: "In Progress",
        priority: "High",
        assigneeIds: ["u-ol", "u-jm"],
        dueDate: "2026-11-26",
        subtasks: createSubtasks(3, 5),
        trackedMinutes: 160,
        comments: [],
        createdAt: "2026-11-02T13:00:00Z",
        updatedAt: "2026-11-04T15:00:00Z",
        isArchived: false
    },
    {
        id: "task-114",
        title: "Optimize hero gallery WebP fallbacks",
        description: "Provide crisp fallback thumbnails and lazy loading attributes.",
        projectId: "proj-1",
        status: "To Do",
        priority: "Low",
        assigneeIds: ["u-ar"],
        dueDate: "2026-11-27",
        subtasks: createSubtasks(0, 3),
        trackedMinutes: 0,
        comments: [],
        createdAt: "2026-11-03T09:45:00Z",
        updatedAt: "2026-11-03T09:45:00Z",
        isArchived: false
    },
    {
        id: "task-115",
        title: "Onboarding checklist empty-state copy",
        description: "Refine helper text for newly created workspaces with zero tasks.",
        projectId: "proj-2",
        status: "Done",
        priority: "Low",
        assigneeIds: ["u-mt", "u-ar"],
        dueDate: "2026-11-28",
        subtasks: createSubtasks(2, 2),
        trackedMinutes: 40,
        comments: [],
        createdAt: "2026-11-03T11:20:00Z",
        updatedAt: "2026-11-04T08:50:00Z",
        isArchived: false
    },
    {
        id: "task-116",
        title: "Session timeout warning modal",
        description: "Implement accessible dialog warning before inactive session expiry.",
        projectId: "proj-3",
        status: "To Do",
        priority: "High",
        assigneeIds: ["u-sr"],
        dueDate: "2026-11-29",
        subtasks: createSubtasks(1, 4),
        trackedMinutes: 35,
        comments: [],
        createdAt: "2026-11-03T14:10:00Z",
        updatedAt: "2026-11-04T11:05:00Z",
        isArchived: false
    },
    {
        id: "task-117",
        title: "Seasonal dessert card typography",
        description: "Pair Inter Bold headers with tabular pricing numerals.",
        projectId: "proj-4",
        status: "In Progress",
        priority: "Medium",
        assigneeIds: ["u-dn", "u-jm"],
        dueDate: "2026-12-01",
        subtasks: createSubtasks(2, 3),
        trackedMinutes: 70,
        comments: [],
        createdAt: "2026-11-03T16:00:00Z",
        updatedAt: "2026-11-04T14:30:00Z",
        isArchived: false
    },
    {
        id: "task-118",
        title: "CSV export formatting for regional metrics",
        description: "Format ISO timestamps and workspace timezone labels in exported reports.",
        projectId: "proj-5",
        status: "In Review",
        priority: "Medium",
        assigneeIds: ["u-ol"],
        dueDate: "2026-12-02",
        subtasks: createSubtasks(4, 4),
        trackedMinutes: 110,
        comments: [],
        createdAt: "2026-11-04T08:15:00Z",
        updatedAt: "2026-11-04T16:45:00Z",
        isArchived: false
    },
    {
        id: "task-119",
        title: "Gift card checkout confirmation email",
        description: "Design clean HTML email template matching TaskFlow warm beige aesthetic.",
        projectId: "proj-1",
        status: "To Do",
        priority: "Medium",
        assigneeIds: ["u-jm"],
        dueDate: "2026-12-04",
        subtasks: createSubtasks(0, 3),
        trackedMinutes: 0,
        comments: [],
        createdAt: "2026-11-04T09:00:00Z",
        updatedAt: "2026-11-04T09:00:00Z",
        isArchived: false
    },
    {
        id: "task-120",
        title: "Billing seat counter reconciliation",
        description: "Verify active member counts match workspace subscription tier.",
        projectId: "proj-2",
        status: "In Progress",
        priority: "Urgent",
        assigneeIds: ["u-mt", "u-ol"],
        dueDate: "2026-12-05",
        subtasks: createSubtasks(2, 5),
        trackedMinutes: 135,
        comments: [],
        createdAt: "2026-11-04T10:10:00Z",
        updatedAt: "2026-11-04T17:15:00Z",
        isArchived: false
    },
    {
        id: "task-121",
        title: "API key rotation drawer copy",
        description: "Add clear non-destructive confirmation copy for key regeneration.",
        projectId: "proj-3",
        status: "Done",
        priority: "Low",
        assigneeIds: ["u-sr"],
        dueDate: "2026-12-07",
        subtasks: createSubtasks(3, 3),
        trackedMinutes: 55,
        comments: [],
        createdAt: "2026-11-04T11:00:00Z",
        updatedAt: "2026-11-04T15:20:00Z",
        isArchived: false
    },
    {
        id: "task-122",
        title: "QR table ordering standee mockup",
        description: "Render vector SVG QR frame with sage green border accent.",
        projectId: "proj-4",
        status: "To Do",
        priority: "Low",
        assigneeIds: ["u-dn"],
        dueDate: "2026-12-09",
        subtasks: createSubtasks(1, 2),
        trackedMinutes: 25,
        comments: [],
        createdAt: "2026-11-04T12:00:00Z",
        updatedAt: "2026-11-04T12:00:00Z",
        isArchived: false
    },
    {
        id: "task-123",
        title: "Cluster marker zoom transition",
        description: "Respect prefers-reduced-motion when expanding regional pins.",
        projectId: "proj-5",
        status: "In Progress",
        priority: "High",
        assigneeIds: ["u-ar", "u-ol"],
        dueDate: "2026-12-11",
        subtasks: createSubtasks(3, 4),
        trackedMinutes: 175,
        comments: [],
        createdAt: "2026-11-04T13:30:00Z",
        updatedAt: "2026-11-04T17:40:00Z",
        isArchived: false
    },
    {
        id: "task-124",
        title: "End-of-year milestone summary report",
        description: "Compile cross-project completion metrics and time tracking summaries.",
        projectId: "proj-2",
        status: "To Do",
        priority: "Medium",
        assigneeIds: ["u-mt", "u-jm"],
        dueDate: "2026-12-14",
        subtasks: createSubtasks(0, 4),
        trackedMinutes: 0,
        comments: [],
        createdAt: "2026-11-04T14:45:00Z",
        updatedAt: "2026-11-04T14:45:00Z",
        isArchived: false
    }
];

const DEFAULT_SAVED_VIEWS = [
    {
        id: "my-tasks",
        name: "My Tasks",
        filters: { search: "", project: "all", status: "all", priority: "all", assignee: "all", due: "any", sort: "dueDateAsc" }
    },
    {
        id: "high-priority",
        name: "High & Urgent Priority",
        filters: { search: "", project: "all", status: "all", priority: "High", assignee: "all", due: "any", sort: "dueDateAsc" }
    },
    {
        id: "in-review",
        name: "Ready for Review",
        filters: { search: "", project: "all", status: "In Review", priority: "all", assignee: "all", due: "any", sort: "dueDateAsc" }
    },
    {
        id: "completed",
        name: "Completed Tasks",
        filters: { search: "", project: "all", status: "Done", priority: "all", assignee: "all", due: "any", sort: "updatedDesc" }
    }
];

/* ======================================================================
   APPLICATION STATE & PERSISTENCE
   ====================================================================== */
function loadStore() {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return null;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.tasks)) {
            return null;
        }
        return parsed;
    } catch (err) {
        return null;
    }
}

const persisted = LIVE ? null : loadStore();

/* The standalone editor uses its own draft schema. Import each created task once. */
function includeCreatedTasks(tasks) {
    try {
        const created = JSON.parse(localStorage.getItem("taskflow.preview.tasks.v1") || "[]");
        if (!Array.isArray(created)) return tasks;
        const known = new Set(tasks.map(task => task.id));
        const statusLabels = {todo:"To Do", in_progress:"In Progress", in_review:"In Review", done:"Done"};
        const priorityLabels = {low:"Low", medium:"Medium", high:"High", urgent:"Urgent"};
        const imported = [];
        for (const task of created) {
            if (!task?.id || !task.title || known.has(task.id)) continue;
            known.add(task.id);
            imported.push({
                ...task,
                projectId: task.projectId === "proj-restaurant" ? "proj-1" : task.projectId,
                assigneeIds: task.assigneeIds || [],
                status: statusLabels[task.status] || "To Do",
                priority: priorityLabels[task.priority] || "Medium",
                subtasks: (task.checklist || []).map(item => ({id:item.id,title:item.title,done:!!item.completed})),
                comments: [], trackedMinutes: 0, updatedAt: task.createdAt, isArchived: false
            });
        }
        return [...imported, ...tasks];
    } catch {
        return tasks;
    }
}

const state = {
    workspaceId: LIVE ? (LIVE.workspaces[0]?.id ?? "") : (persisted?.workspaceId || "ws-1"),
    tasks: LIVE ? LIVE.tasks : includeCreatedTasks(persisted?.tasks || structuredClone(SEED_TASKS)),
    savedViews: persisted?.savedViews || structuredClone(DEFAULT_SAVED_VIEWS),
    activeViewId: "my-tasks",
    viewMode: "list",
    selectedIds: new Set(LIVE ? [] : ["task-101", "task-102"]),
    filters: {
        search: "",
        project: "all",
        status: "all",
        priority: "all",
        assignee: "all",
        due: "any",
        sort: "dueDateAsc"
    },
    page: 1,
    pageSize: 8,
    activeDrawerTaskId: null,
    timerRunningTaskId: null,
    timerInterval: null,
    draftSubtasks: [],
    draftAssignees: new Set([LIVE?.userId ?? "u-ar"]),
    pendingConfirm: null
};

/* API mode: every change goes through persistStore(); the sync sends the differences to the server. */
const sync = LIVE ? liveApi.createIndexSync({
    onIdChange: (localId, serverId) => {
        if (state.selectedIds.delete(localId)) {
            state.selectedIds.add(serverId);
        }
        if (state.activeDrawerTaskId === localId) {
            state.activeDrawerTaskId = serverId;
        }
        renderAll();
    },
    onError: async (error) => {
        showToast(error?.message || "Could not save the change. Reloading from the server.");
        const fresh = await liveApi.loadTasksIndexData().catch(() => null);
        if (fresh) {
            state.tasks = fresh.tasks;
            sync.reset(state.tasks);
            renderAll();
        }
    }
}) : null;
sync?.reset(state.tasks);

function persistStore() {
    if (sync) {
        sync.push(state.tasks);
    }
    try {
        const payload = {
            version: 1,
            workspaceId: state.workspaceId,
            tasks: LIVE ? [] : state.tasks,
            savedViews: state.savedViews
        };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
        // Ignore storage quota errors in restricted sandboxes
    }
}

/* ======================================================================
   DOM REFERENCES
   ====================================================================== */
const dom = {
    filterSearch: document.querySelector("[data-filter-search]"),
    projectFilter: document.querySelector("[data-filter-project]"),
    statusFilter: document.querySelector("[data-filter-status]"),
    priorityFilter: document.querySelector("[data-filter-priority]"),
    assigneeFilter: document.querySelector("[data-filter-assignee]"),
    dueFilter: document.querySelector("[data-filter-due]"),
    sortSelect: document.querySelector("[data-sort-select]"),
    savedViewsSelect: document.querySelector("[data-saved-views]"),
    totalBadge: document.querySelector("[data-total-badge]"),
    bulkBar: document.querySelector("[data-bulk-bar]"),
    bulkCount: document.querySelector("[data-bulk-count]"),
    selectAllCheckbox: document.querySelector("[data-select-all]"),
    listContainer: document.querySelector("[data-list-container]"),
    boardContainer: document.querySelector("[data-board-container]"),
    kanbanGrid: document.querySelector("[data-kanban-grid]"),
    tbody: document.querySelector("[data-tasks-tbody]"),
    emptyState: document.querySelector("[data-empty-state]"),
    tableFooter: document.querySelector("[data-table-footer]"),
    paginationSummary: document.querySelector("[data-pagination-summary]"),
    paginationButtons: document.querySelector("[data-pagination-buttons]"),
    pageSizeSelect: document.querySelector("[data-page-size]"),
    floatingMenu: document.querySelector("[data-floating-menu]"),
    taskDialog: document.querySelector("[data-task-dialog]"),
    taskForm: document.querySelector("[data-task-form]"),
    taskDialogTitle: document.querySelector("[data-task-dialog-title]"),
    formId: document.querySelector("[data-form-id]"),
    formTitle: document.querySelector("[data-form-title]"),
    titleError: document.querySelector("[data-title-error]"),
    formDesc: document.querySelector("[data-form-desc]"),
    formProject: document.querySelector("[data-form-project]"),
    formStatus: document.querySelector("[data-form-status]"),
    formPriority: document.querySelector("[data-form-priority]"),
    formDue: document.querySelector("[data-form-due]"),
    formAssignees: document.querySelector("[data-form-assignees]"),
    newSubtaskInput: document.querySelector("[data-new-subtask-input]"),
    formSubtasksList: document.querySelector("[data-form-subtasks-list]"),
    viewDialog: document.querySelector("[data-view-dialog]"),
    viewForm: document.querySelector("[data-view-form]"),
    viewNameInput: document.querySelector("[data-view-name-input]"),
    viewError: document.querySelector("[data-view-error]"),
    confirmDialog: document.querySelector("[data-confirm-dialog]"),
    confirmTitle: document.querySelector("[data-confirm-title]"),
    confirmMessage: document.querySelector("[data-confirm-message]"),
    drawerBackdrop: document.querySelector("[data-drawer-backdrop]"),
    taskDrawer: document.querySelector("[data-task-drawer]"),
    drawerStatus: document.querySelector("[data-drawer-status]"),
    drawerPriority: document.querySelector("[data-drawer-priority]"),
    drawerContent: document.querySelector("[data-drawer-content]"),
    toastRegion: document.querySelector("[data-toast-region]")
};

/* ======================================================================
   SVG ICON BUILDERS (Zero Emojis)
   ====================================================================== */
function createSvgIcon(paths, size = 16, strokeWidth = 2) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", String(strokeWidth));
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    paths.forEach((d) => {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        svg.appendChild(path);
    });
    return svg;
}

function getPriorityIcon(priority) {
    if (priority === "Urgent" || priority === "High") {
        return createSvgIcon(["M17 11l-5-5-5 5", "M17 18l-5-5-5 5"], 14, 2.2);
    }
    if (priority === "Medium") {
        return createSvgIcon(["M17 11l-5-5-5 5", "M17 18l-5-5-5 5"], 14, 2.2);
    }
    return createSvgIcon(["M12 5v14", "M19 12l-7 7-7-7"], 14, 2.2);
}

function getFolderIcon() {
    return createSvgIcon(["M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"], 16, 1.9);
}

function getCalendarIcon() {
    return createSvgIcon([
        "M3 4h18v18H3z",
        "M16 2v4",
        "M8 2v4",
        "M3 10h18"
    ], 15, 1.9);
}

function getEyeIcon() {
    return createSvgIcon([
        "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z",
        "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"
    ], 16, 1.9);
}

function getPencilIcon() {
    return createSvgIcon([
        "M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"
    ], 15, 1.9);
}

function getDotsIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    [5, 12, 19].forEach((cy) => {
        const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        c.setAttribute("cx", "12");
        c.setAttribute("cy", String(cy));
        c.setAttribute("r", "1.7");
        svg.appendChild(c);
    });
    return svg;
}

/* ======================================================================
   HELPERS & SELECTORS
   ====================================================================== */
function getProjectById(projectId) {
    return PROJECTS.find((p) => p.id === projectId) || { id: projectId, name: "General Project" };
}

function getMemberById(memberId) {
    return MEMBERS.find((m) => m.id === memberId) || { id: memberId, initials: "??", name: "Unassigned", bg: "#F5EFE6", color: "#64748B" };
}

function formatDisplayDate(isoDate) {
    if (!isoDate) {
        return "No due date";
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

function isOverdue(task) {
    if (!task.dueDate || task.status === "Done") {
        return false;
    }
    // Reference workspace current date: Nov 30, 2026
    return task.dueDate < "2026-11-05";
}

function getFilteredTasks() {
    const query = state.filters.search.trim().toLowerCase();

    const filtered = state.tasks.filter((task) => {
        if (task.isArchived) {
            return false;
        }
        if (state.filters.project !== "all" && task.projectId !== state.filters.project) {
            return false;
        }
        if (state.filters.status !== "all" && task.status !== state.filters.status) {
            return false;
        }
        if (state.filters.priority !== "all" && task.priority !== state.filters.priority) {
            return false;
        }
        if (state.filters.assignee !== "all" && !task.assigneeIds.includes(state.filters.assignee)) {
            return false;
        }
        if (state.filters.due === "overdue" && !isOverdue(task)) {
            return false;
        }
        if (state.filters.due === "next7" && !(task.dueDate >= "2026-11-05" && task.dueDate <= "2026-11-18")) {
            return false;
        }
        if (state.filters.due === "nov2026" && !task.dueDate.startsWith("2026-11")) {
            return false;
        }
        if (state.filters.due === "dec2026" && !task.dueDate.startsWith("2026-12")) {
            return false;
        }
        if (query) {
            const projectName = getProjectById(task.projectId).name.toLowerCase();
            const titleMatch = task.title.toLowerCase().includes(query);
            const descMatch = (task.description || "").toLowerCase().includes(query);
            const projMatch = projectName.includes(query);
            if (!titleMatch && !descMatch && !projMatch) {
                return false;
            }
        }
        return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
        switch (state.filters.sort) {
            case "dueDateDesc":
                return (b.dueDate || "").localeCompare(a.dueDate || "");
            case "priorityDesc":
                return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
            case "newest":
                return (b.createdAt || "").localeCompare(a.createdAt || "");
            case "updatedDesc":
                return (b.updatedAt || "").localeCompare(a.updatedAt || "");
            case "dueDateAsc":
            default:
                return (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31");
        }
    });

    return sorted;
}

function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast-item";
    toast.appendChild(createSvgIcon(["M20 6L9 17l-5-5"], 16, 2.3));
    const text = document.createElement("span");
    text.textContent = message;
    toast.appendChild(text);
    dom.toastRegion.appendChild(toast);

    window.setTimeout(() => {
        toast.remove();
    }, 3200);
}

/* ======================================================================
   RENDERING FUNCTIONS
   ====================================================================== */
function populateSelectControls() {
    // Project Filter & Modal Select
    PROJECTS.forEach((proj) => {
        const opt1 = document.createElement("option");
        opt1.value = proj.id;
        opt1.textContent = proj.name;
        dom.projectFilter.appendChild(opt1);

        const opt2 = document.createElement("option");
        opt2.value = proj.id;
        opt2.textContent = proj.name;
        dom.formProject.appendChild(opt2);
    });

    // Assignee Filter
    MEMBERS.forEach((member) => {
        const opt = document.createElement("option");
        opt.value = member.id;
        opt.textContent = `${member.name} (${member.initials})`;
        dom.assigneeFilter.appendChild(opt);
    });

    renderSavedViewsOptions();
}

function renderSavedViewsOptions() {
    dom.savedViewsSelect.innerHTML = "";
    state.savedViews.forEach((view) => {
        const opt = document.createElement("option");
        opt.value = view.id;
        opt.textContent = view.name;
        dom.savedViewsSelect.appendChild(opt);
    });

    const saveOpt = document.createElement("option");
    saveOpt.value = "__save_new__";
    saveOpt.textContent = "+ Save Current View...";
    dom.savedViewsSelect.appendChild(saveOpt);

    dom.savedViewsSelect.value = state.activeViewId;
}

function renderBulkBar(visibleTasks) {
    const activeIds = new Set(state.tasks.filter((t) => !t.isArchived).map((t) => t.id));
    for (const id of state.selectedIds) {
        if (!activeIds.has(id)) {
            state.selectedIds.delete(id);
        }
    }

    const count = state.selectedIds.size;
    if (count > 0) {
        dom.bulkBar.classList.add("is-visible");
        dom.bulkCount.textContent = `${count} ${count === 1 ? "task" : "tasks"} selected`;
    } else {
        dom.bulkBar.classList.remove("is-visible");
    }

    const pageIds = visibleTasks.map((t) => t.id);
    const allPageSelected = pageIds.length > 0 && pageIds.every((id) => state.selectedIds.has(id));
    dom.selectAllCheckbox.checked = allPageSelected;
    dom.selectAllCheckbox.indeterminate = !allPageSelected && pageIds.some((id) => state.selectedIds.has(id));
}

function renderTaskRow(task) {
    const tr = document.createElement("tr");
    const isSelected = state.selectedIds.has(task.id);
    if (isSelected) {
        tr.classList.add("is-selected");
    }

    // 1. Checkbox
    const tdCheck = document.createElement("td");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "tf-checkbox";
    checkbox.checked = isSelected;
    checkbox.setAttribute("aria-label", `Select task ${task.title}`);
    checkbox.addEventListener("change", () => {
        if (checkbox.checked) {
            state.selectedIds.add(task.id);
        } else {
            state.selectedIds.delete(task.id);
        }
        renderAll();
    });
    tdCheck.appendChild(checkbox);
    tr.appendChild(tdCheck);

    // 2. Task Title
    const tdTitle = document.createElement("td");
    const titleBtn = document.createElement("button");
    titleBtn.type = "button";
    titleBtn.className = "task-title-btn";
    titleBtn.textContent = task.title;
    titleBtn.addEventListener("click", () => openTaskDrawer(task.id));
    tdTitle.appendChild(titleBtn);
    tr.appendChild(tdTitle);

    // 3. Project
    const tdProject = document.createElement("td");
    const projWrap = document.createElement("span");
    projWrap.className = "project-cell";
    projWrap.appendChild(getFolderIcon());
    const projText = document.createElement("span");
    projText.textContent = getProjectById(task.projectId).name;
    projWrap.appendChild(projText);
    tdProject.appendChild(projWrap);
    tr.appendChild(tdProject);

    // 4. Status
    const tdStatus = document.createElement("td");
    const statusPill = document.createElement("span");
    statusPill.className = "status-badge";
    statusPill.dataset.status = task.status;
    statusPill.textContent = task.status;
    tdStatus.appendChild(statusPill);
    tr.appendChild(tdStatus);

    // 5. Priority
    const tdPriority = document.createElement("td");
    const prioPill = document.createElement("span");
    prioPill.className = "priority-badge";
    prioPill.dataset.priority = task.priority;
    prioPill.appendChild(getPriorityIcon(task.priority));
    const prioText = document.createElement("span");
    prioText.textContent = task.priority;
    prioPill.appendChild(prioText);
    tdPriority.appendChild(prioPill);
    tr.appendChild(tdPriority);

    // 6. Assignees
    const tdAssignees = document.createElement("td");
    const stack = document.createElement("div");
    stack.className = "assignee-stack";
    task.assigneeIds.forEach((memberId) => {
        const member = getMemberById(memberId);
        const chip = document.createElement("span");
        chip.className = "assignee-chip";
        chip.style.backgroundColor = member.bg;
        chip.style.color = member.color;
        chip.title = member.name;
        chip.textContent = member.initials;
        stack.appendChild(chip);
    });
    tdAssignees.appendChild(stack);
    tr.appendChild(tdAssignees);

    // 7. Due Date
    const tdDue = document.createElement("td");
    const dueWrap = document.createElement("span");
    dueWrap.className = "due-date-cell";
    if (isOverdue(task)) {
        dueWrap.classList.add("is-overdue");
    }
    dueWrap.appendChild(getCalendarIcon());
    const dueText = document.createElement("span");
    dueText.textContent = formatDisplayDate(task.dueDate);
    dueWrap.appendChild(dueText);
    tdDue.appendChild(dueWrap);
    tr.appendChild(tdDue);

    // 8. Subtasks Progress
    const tdSubtasks = document.createElement("td");
    const subWrap = document.createElement("div");
    subWrap.className = "subtasks-cell";
    const totalSub = task.subtasks.length;
    const doneSub = task.subtasks.filter((s) => s.done).length;
    const pct = totalSub > 0 ? Math.round((doneSub / totalSub) * 100) : 0;

    const ratio = document.createElement("span");
    ratio.className = "subtasks-ratio";
    ratio.textContent = `${doneSub}/${totalSub}`;
    subWrap.appendChild(ratio);

    const track = document.createElement("div");
    track.className = "subtasks-track";
    const fill = document.createElement("div");
    fill.className = "subtasks-fill";
    fill.style.width = `${pct}%`;
    track.appendChild(fill);
    subWrap.appendChild(track);
    tdSubtasks.appendChild(subWrap);
    tr.appendChild(tdSubtasks);

    // 9. Actions (Eye, Pencil, Three-Dots Menu)
    const tdActions = document.createElement("td");
    const actionsWrap = document.createElement("div");
    actionsWrap.className = "row-actions";

    const viewBtn = document.createElement("button");
    viewBtn.type = "button";
    viewBtn.className = "row-icon-btn";
    viewBtn.setAttribute("aria-label", `View details for ${task.title}`);
    viewBtn.title = "View Details";
    viewBtn.appendChild(getEyeIcon());
    viewBtn.addEventListener("click", () => openTaskDrawer(task.id));
    actionsWrap.appendChild(viewBtn);

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "row-icon-btn";
    editBtn.setAttribute("aria-label", `Edit ${task.title}`);
    editBtn.title = "Edit Task";
    editBtn.appendChild(getPencilIcon());
    editBtn.addEventListener("click", () => openTaskModal(task.id));
    actionsWrap.appendChild(editBtn);

    const moreBtn = document.createElement("button");
    moreBtn.type = "button";
    moreBtn.className = "row-icon-btn";
    moreBtn.setAttribute("aria-label", `More actions for ${task.title}`);
    moreBtn.title = "More Actions";
    moreBtn.appendChild(getDotsIcon());
    moreBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openFloatingMenu(moreBtn, [
            {
                label: "Open Task Details",
                action: () => openTaskDrawer(task.id)
            },
            {
                label: "Duplicate Task",
                action: () => duplicateTask(task.id)
            },
            {
                label: "Archive Task",
                action: () => requestArchiveTasks([task.id])
            },
            {
                label: "Delete Permanently",
                danger: true,
                action: () => requestDeleteTask(task.id)
            }
        ]);
    });
    actionsWrap.appendChild(moreBtn);

    tdActions.appendChild(actionsWrap);
    tr.appendChild(tdActions);

    return tr;
}

function renderPagination(totalItems, totalPages, startIdx, endIdx) {
    if (totalItems === 0) {
        dom.tableFooter.hidden = true;
        return;
    }
    dom.tableFooter.hidden = false;
    dom.paginationSummary.textContent = `Showing ${startIdx + 1} \u2013 ${endIdx} of ${totalItems} tasks`;
    dom.paginationButtons.innerHTML = "";

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "page-btn";
    prevBtn.disabled = state.page <= 1;
    prevBtn.setAttribute("aria-label", "Previous page");
    prevBtn.appendChild(createSvgIcon(["M15 18l-6-6 6-6"], 15, 2.1));
    prevBtn.addEventListener("click", () => {
        if (state.page > 1) {
            state.page -= 1;
            renderAll();
        }
    });
    dom.paginationButtons.appendChild(prevBtn);

    for (let p = 1; p <= totalPages; p += 1) {
        const pageBtn = document.createElement("button");
        pageBtn.type = "button";
        pageBtn.className = "page-btn";
        if (p === state.page) {
            pageBtn.classList.add("is-active");
            pageBtn.setAttribute("aria-current", "page");
        }
        pageBtn.textContent = String(p);
        pageBtn.addEventListener("click", () => {
            state.page = p;
            renderAll();
        });
        dom.paginationButtons.appendChild(pageBtn);
    }

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "page-btn";
    nextBtn.disabled = state.page >= totalPages;
    nextBtn.setAttribute("aria-label", "Next page");
    nextBtn.appendChild(createSvgIcon(["M9 18l6-6-6-6"], 15, 2.1));
    nextBtn.addEventListener("click", () => {
        if (state.page < totalPages) {
            state.page += 1;
            renderAll();
        }
    });
    dom.paginationButtons.appendChild(nextBtn);
}

function renderKanbanBoard(filteredTasks) {
    dom.kanbanGrid.innerHTML = "";

    STATUS_COLUMNS.forEach((statusName, colIndex) => {
        const colTasks = filteredTasks.filter((t) => t.status === statusName);
        const colEl = document.createElement("div");
        colEl.className = "kanban-col";

        colEl.addEventListener("dragover", (ev) => {
            ev.preventDefault();
            colEl.classList.add("is-drag-over");
        });
        colEl.addEventListener("dragleave", () => {
            colEl.classList.remove("is-drag-over");
        });
        colEl.addEventListener("drop", (ev) => {
            ev.preventDefault();
            colEl.classList.remove("is-drag-over");
            const draggedTaskId = ev.dataTransfer?.getData("text/plain");
            if (draggedTaskId) {
                updateTaskStatus(draggedTaskId, statusName);
            }
        });

        const header = document.createElement("div");
        header.className = "kanban-col-header";
        const badge = document.createElement("span");
        badge.className = "status-badge";
        badge.dataset.status = statusName;
        badge.textContent = statusName;
        header.appendChild(badge);

        const count = document.createElement("span");
        count.className = "kanban-col-count";
        count.textContent = String(colTasks.length);
        header.appendChild(count);
        colEl.appendChild(header);

        const cardsWrap = document.createElement("div");
        cardsWrap.className = "kanban-cards";

        colTasks.forEach((task) => {
            const card = document.createElement("article");
            card.className = "kanban-card";
            card.draggable = true;
            card.addEventListener("dragstart", (ev) => {
                ev.dataTransfer?.setData("text/plain", task.id);
            });

            const top = document.createElement("div");
            top.className = "kanban-card-top";
            const prio = document.createElement("span");
            prio.className = "priority-badge";
            prio.dataset.priority = task.priority;
            prio.appendChild(getPriorityIcon(task.priority));
            const prioTxt = document.createElement("span");
            prioTxt.textContent = task.priority;
            prio.appendChild(prioTxt);
            top.appendChild(prio);

            const proj = document.createElement("span");
            proj.style.fontSize = "12px";
            proj.style.color = "var(--tf-slate)";
            proj.textContent = getProjectById(task.projectId).name;
            top.appendChild(proj);
            card.appendChild(top);

            const titleBtn = document.createElement("button");
            titleBtn.type = "button";
            titleBtn.className = "kanban-card-title";
            titleBtn.textContent = task.title;
            titleBtn.addEventListener("click", () => openTaskDrawer(task.id));
            card.appendChild(titleBtn);

            const footer = document.createElement("div");
            footer.className = "kanban-card-footer";

            const stack = document.createElement("div");
            stack.className = "assignee-stack";
            task.assigneeIds.forEach((mid) => {
                const m = getMemberById(mid);
                const chip = document.createElement("span");
                chip.className = "assignee-chip";
                chip.style.backgroundColor = m.bg;
                chip.style.color = m.color;
                chip.textContent = m.initials;
                stack.appendChild(chip);
            });
            footer.appendChild(stack);

            // Touch-safe and keyboard-accessible column move controls
            const moveWrap = document.createElement("div");
            moveWrap.className = "kanban-move-btns";
            if (colIndex > 0) {
                const prevStatus = STATUS_COLUMNS[colIndex - 1];
                const leftBtn = document.createElement("button");
                leftBtn.type = "button";
                leftBtn.className = "row-icon-btn";
                leftBtn.title = `Move to ${prevStatus}`;
                leftBtn.setAttribute("aria-label", `Move ${task.title} to ${prevStatus}`);
                leftBtn.appendChild(createSvgIcon(["M15 18l-6-6 6-6"], 14, 2));
                leftBtn.addEventListener("click", () => updateTaskStatus(task.id, prevStatus));
                moveWrap.appendChild(leftBtn);
            }
            if (colIndex < STATUS_COLUMNS.length - 1) {
                const nextStatus = STATUS_COLUMNS[colIndex + 1];
                const rightBtn = document.createElement("button");
                rightBtn.type = "button";
                rightBtn.className = "row-icon-btn";
                rightBtn.title = `Move to ${nextStatus}`;
                rightBtn.setAttribute("aria-label", `Move ${task.title} to ${nextStatus}`);
                rightBtn.appendChild(createSvgIcon(["M9 18l6-6-6-6"], 14, 2));
                rightBtn.addEventListener("click", () => updateTaskStatus(task.id, nextStatus));
                moveWrap.appendChild(rightBtn);
            }
            footer.appendChild(moveWrap);
            card.appendChild(footer);
            cardsWrap.appendChild(card);
        });

        colEl.appendChild(cardsWrap);
        dom.kanbanGrid.appendChild(colEl);
    });
}

function renderAll() {
    const filteredTasks = getFilteredTasks();
    const totalItems = filteredTasks.length;

    dom.totalBadge.textContent = `${totalItems} ${totalItems === 1 ? "Task" : "Tasks"}`;

    const totalPages = Math.max(1, Math.ceil(totalItems / state.pageSize));
    if (state.page > totalPages) {
        state.page = totalPages;
    }

    const startIdx = (state.page - 1) * state.pageSize;
    const endIdx = Math.min(startIdx + state.pageSize, totalItems);
    const pageSlice = filteredTasks.slice(startIdx, endIdx);

    renderBulkBar(pageSlice);

    if (state.viewMode === "list") {
        dom.listContainer.hidden = false;
        dom.boardContainer.hidden = true;

        dom.tbody.innerHTML = "";
        if (pageSlice.length === 0) {
            dom.emptyState.hidden = false;
        } else {
            dom.emptyState.hidden = true;
            pageSlice.forEach((task) => {
                dom.tbody.appendChild(renderTaskRow(task));
            });
        }

        renderPagination(totalItems, totalPages, startIdx, endIdx);
    } else {
        dom.listContainer.hidden = true;
        dom.boardContainer.hidden = false;
        renderKanbanBoard(filteredTasks);
    }

    if (state.activeDrawerTaskId) {
        renderTaskDrawerContent(state.activeDrawerTaskId);
    }
}

/* ======================================================================
   TASK MUTATIONS & WORKFLOWS
   ====================================================================== */
function updateTaskStatus(taskId, newStatus) {
    const target = state.tasks.find((t) => t.id === taskId);
    if (!target) {
        return;
    }
    target.status = newStatus;
    target.updatedAt = new Date().toISOString();
    persistStore();
    renderAll();
    showToast(`Updated "${target.title}" to ${newStatus}`);
}

async function duplicateTask(taskId) {
    const source = state.tasks.find((t) => t.id === taskId);
    if (!source) {
        return;
    }
    if (LIVE) {
        await liveApi.loadTaskDetail(source, sync);
    }
    const copy = structuredClone(source);
    copy.id = `task-${Date.now()}`;
    copy.title = `${source.title} (Copy)`;
    copy.createdAt = new Date().toISOString();
    copy.updatedAt = copy.createdAt;
    state.tasks.unshift(copy);
    persistStore();
    renderAll();
    showToast(`Duplicated "${source.title}"`);
}

function requestArchiveTasks(ids) {
    const count = ids.length;
    openConfirmDialog(
        count === 1 ? "Archive Task" : `Archive ${count} Tasks`,
        `Are you sure you want to archive ${count === 1 ? "this task" : `these ${count} tasks`}? Archived tasks are hidden from the active workspace list in demo state.`,
        () => {
            const idSet = new Set(ids);
            state.tasks.forEach((t) => {
                if (idSet.has(t.id)) {
                    t.isArchived = true;
                    t.updatedAt = new Date().toISOString();
                }
            });
            ids.forEach((id) => state.selectedIds.delete(id));
            if (state.activeDrawerTaskId && idSet.has(state.activeDrawerTaskId)) {
                closeTaskDrawer();
            }
            persistStore();
            renderAll();
            showToast(`Archived ${count} ${count === 1 ? "task" : "tasks"}`);
        }
    );
}

function requestDeleteTask(taskId) {
    const target = state.tasks.find((t) => t.id === taskId);
    if (!target) {
        return;
    }
    openConfirmDialog(
        "Delete Task Permanently",
        LIVE ? `Delete "${target.title}" permanently? This action cannot be undone.` : `Delete "${target.title}" from local demo storage? This action cannot be undone.`,
        () => {
            state.tasks = state.tasks.filter((t) => t.id !== taskId);
            state.selectedIds.delete(taskId);
            if (state.activeDrawerTaskId === taskId) {
                closeTaskDrawer();
            }
            persistStore();
            renderAll();
            showToast(`Deleted "${target.title}"`);
        }
    );
}

/* ======================================================================
   CREATE / EDIT MODAL LOGIC
   ====================================================================== */
function renderDraftAssignees() {
    dom.formAssignees.innerHTML = "";
    MEMBERS.forEach((member) => {
        const picked = state.draftAssignees.has(member.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "assignee-toggle-chip";
        if (picked) {
            btn.classList.add("is-picked");
        }
        btn.setAttribute("aria-pressed", String(picked));

        const avatar = document.createElement("span");
        avatar.className = "assignee-chip";
        avatar.style.width = "24px";
        avatar.style.height = "24px";
        avatar.style.border = "0";
        avatar.style.backgroundColor = member.bg;
        avatar.style.color = member.color;
        avatar.textContent = member.initials;
        btn.appendChild(avatar);

        const name = document.createElement("span");
        name.textContent = member.name;
        btn.appendChild(name);

        btn.addEventListener("click", () => {
            if (state.draftAssignees.has(member.id)) {
                if (state.draftAssignees.size > 1) {
                    state.draftAssignees.delete(member.id);
                }
            } else {
                state.draftAssignees.add(member.id);
            }
            renderDraftAssignees();
        });

        dom.formAssignees.appendChild(btn);
    });
}

function renderDraftSubtasks() {
    dom.formSubtasksList.innerHTML = "";
    state.draftSubtasks.forEach((sub, idx) => {
        const row = document.createElement("div");
        row.style.display = "flex";
        row.style.alignItems = "center";
        row.style.justifyContent = "space-between";
        row.style.padding = "6px 10px";
        row.style.borderRadius = "8px";
        row.style.backgroundColor = "var(--tf-off-white)";
        row.style.border = "1px solid var(--tf-border-subtle)";

        const left = document.createElement("label");
        left.style.display = "flex";
        left.style.alignItems = "center";
        left.style.gap = "8px";
        left.style.cursor = "pointer";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "tf-checkbox";
        cb.checked = sub.done;
        cb.addEventListener("change", () => {
            sub.done = cb.checked;
        });
        left.appendChild(cb);

        const span = document.createElement("span");
        span.textContent = sub.title;
        left.appendChild(span);
        row.appendChild(left);

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "row-icon-btn";
        delBtn.setAttribute("aria-label", `Remove subtask ${sub.title}`);
        delBtn.appendChild(createSvgIcon(["M18 6L6 18", "M6 6l12 12"], 14, 2));
        delBtn.addEventListener("click", () => {
            state.draftSubtasks.splice(idx, 1);
            renderDraftSubtasks();
        });
        row.appendChild(delBtn);

        dom.formSubtasksList.appendChild(row);
    });
}

async function openTaskModal(taskId = null) {
    dom.formTitle.removeAttribute("aria-invalid");
    dom.titleError.hidden = true;

    if (taskId) {
        const existing = state.tasks.find((t) => t.id === taskId);
        if (!existing) {
            return;
        }
        if (LIVE) {
            try {
                await liveApi.loadTaskDetail(existing, sync);
            } catch (error) {
                showToast(error.message);
                return;
            }
        }
        dom.taskDialogTitle.textContent = "Edit Task";
        dom.formId.value = existing.id;
        dom.formTitle.value = existing.title;
        dom.formDesc.value = existing.description || "";
        dom.formProject.value = existing.projectId;
        dom.formStatus.value = existing.status;
        dom.formPriority.value = existing.priority;
        dom.formDue.value = existing.dueDate || (LIVE ? "" : "2026-11-25");
        state.draftAssignees = new Set(existing.assigneeIds);
        state.draftSubtasks = structuredClone(existing.subtasks);
    } else {
        dom.taskDialogTitle.textContent = "Create New Task";
        dom.formId.value = "";
        dom.formTitle.value = "";
        dom.formDesc.value = "";
        dom.formProject.value = LIVE ? (PROJECTS[0]?.id ?? "") : "proj-1";
        dom.formStatus.value = "To Do";
        dom.formPriority.value = "Medium";
        dom.formDue.value = LIVE ? "" : "2026-11-25";
        state.draftAssignees = new Set([LIVE?.userId ?? "u-ar"]);
        state.draftSubtasks = LIVE ? [] : [
            { id: "st-new-1", title: "Define initial requirements", done: false }
        ];
    }

    renderDraftAssignees();
    renderDraftSubtasks();
    dom.taskDialog.showModal();
    dom.formTitle.focus();
}

/* ======================================================================
   TASK DETAILS SLIDE-OVER DRAWER
   ====================================================================== */
async function openTaskDrawer(taskId) {
    state.activeDrawerTaskId = taskId;
    const opened = state.tasks.find((t) => t.id === taskId);
    if (LIVE && opened) {
        try {
            await liveApi.loadTaskDetail(opened, sync);
        } catch (error) {
            showToast(error.message);
        }
    }
    renderTaskDrawerContent(taskId);
    dom.drawerBackdrop.classList.add("is-open");
    dom.taskDrawer.classList.add("is-open");
    dom.taskDrawer.setAttribute("aria-hidden", "false");
}

function closeTaskDrawer() {
    state.activeDrawerTaskId = null;
    dom.drawerBackdrop.classList.remove("is-open");
    dom.taskDrawer.classList.remove("is-open");
    dom.taskDrawer.setAttribute("aria-hidden", "true");
}

function renderTaskDrawerContent(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) {
        closeTaskDrawer();
        return;
    }

    dom.drawerStatus.dataset.status = task.status;
    dom.drawerStatus.textContent = task.status;
    dom.drawerPriority.dataset.priority = task.priority;
    dom.drawerPriority.textContent = task.priority;

    dom.drawerContent.innerHTML = "";

    const title = document.createElement("h2");
    title.style.margin = "0 0 8px";
    title.style.fontSize = "20px";
    title.style.color = "var(--tf-forest-dark)";
    title.textContent = task.title;
    dom.drawerContent.appendChild(title);

    const desc = document.createElement("p");
    desc.style.margin = "0 0 18px";
    desc.style.color = "var(--tf-slate)";
    desc.textContent = task.description || "No detailed description added yet.";
    dom.drawerContent.appendChild(desc);

    // Metadata Grid
    const metaBox = document.createElement("div");
    metaBox.className = "drawer-section";
    const metaTitle = document.createElement("h3");
    metaTitle.className = "drawer-section-title";
    metaTitle.textContent = "Task Metadata";
    metaBox.appendChild(metaTitle);

    const metaRows = [
        { label: "Project", value: getProjectById(task.projectId).name },
        { label: "Due Date", value: formatDisplayDate(task.dueDate) },
        { label: "Assignees", value: task.assigneeIds.map((id) => getMemberById(id).name).join(", ") }
    ];
    metaRows.forEach((row) => {
        const line = document.createElement("div");
        line.style.display = "flex";
        line.style.justifyContent = "space-between";
        line.style.padding = "5px 0";
        const k = document.createElement("span");
        k.style.color = "var(--tf-slate)";
        k.textContent = row.label;
        const v = document.createElement("strong");
        v.style.fontWeight = "600";
        v.textContent = row.value;
        line.appendChild(k);
        line.appendChild(v);
        metaBox.appendChild(line);
    });
    dom.drawerContent.appendChild(metaBox);

    // Ahd's Time Tracking Integration Slot
    const timerBox = document.createElement("div");
    timerBox.className = "drawer-section";
    const timerTitle = document.createElement("h3");
    timerTitle.className = "drawer-section-title";
    timerTitle.textContent = "Time Tracking (Ahd Module Slot)";
    timerBox.appendChild(timerTitle);

    const timerRow = document.createElement("div");
    timerRow.style.display = "flex";
    timerRow.style.alignItems = "center";
    timerRow.style.justifyContent = "space-between";

    const hrs = Math.floor((task.trackedMinutes || 0) / 60);
    const mins = (task.trackedMinutes || 0) % 60;
    const timeLabel = document.createElement("span");
    timeLabel.style.fontWeight = "700";
    timeLabel.style.fontSize = "15px";
    timeLabel.textContent = `${hrs}h ${String(mins).padStart(2, "0")}m logged`;
    timerRow.appendChild(timeLabel);

    const isRunning = state.timerRunningTaskId === task.id;
    const timerBtn = document.createElement("button");
    timerBtn.type = "button";
    timerBtn.className = isRunning ? "btn-danger" : "btn-primary-forest";
    timerBtn.style.minHeight = "34px";
    timerBtn.style.padding = "0 14px";
    timerBtn.style.fontSize = "12.5px";
    timerBtn.textContent = isRunning ? "Pause Timer (+1m)" : "Start Timer";
    timerBtn.addEventListener("click", () => {
        if (state.timerRunningTaskId === task.id) {
            state.timerRunningTaskId = null;
            task.trackedMinutes = (task.trackedMinutes || 0) + 1;
            persistStore();
            showToast("Paused timer and logged +1 minute");
        } else {
            state.timerRunningTaskId = task.id;
            showToast(`Started timer for "${task.title}"`);
        }
        renderTaskDrawerContent(task.id);
    });
    if (!LIVE) {
        timerRow.appendChild(timerBtn);
    }
    timerBox.appendChild(timerRow);
    dom.drawerContent.appendChild(timerBox);

    // Interactive Subtasks Checklist
    const subBox = document.createElement("div");
    subBox.className = "drawer-section";
    const subTitle = document.createElement("h3");
    subTitle.className = "drawer-section-title";
    subTitle.textContent = `Subtasks (${task.subtasks.filter((s) => s.done).length}/${task.subtasks.length})`;
    subBox.appendChild(subTitle);

    task.subtasks.forEach((sub) => {
        const label = document.createElement("label");
        label.style.display = "flex";
        label.style.alignItems = "center";
        label.style.gap = "10px";
        label.style.padding = "6px 0";
        label.style.cursor = "pointer";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "tf-checkbox";
        cb.checked = sub.done;
        cb.addEventListener("change", () => {
            sub.done = cb.checked;
            task.updatedAt = new Date().toISOString();
            persistStore();
            renderAll();
        });
        label.appendChild(cb);

        const txt = document.createElement("span");
        txt.textContent = sub.title;
        if (sub.done) {
            txt.style.textDecoration = "line-through";
            txt.style.color = "var(--tf-slate)";
        }
        label.appendChild(txt);
        subBox.appendChild(label);
    });
    dom.drawerContent.appendChild(subBox);

    // Comments Feed
    const commBox = document.createElement("div");
    commBox.className = "drawer-section";
    const commTitle = document.createElement("h3");
    commTitle.className = "drawer-section-title";
    commTitle.textContent = `Internal Comments (${(task.comments || []).length})`;
    commBox.appendChild(commTitle);

    (task.comments || []).forEach((c) => {
        const item = document.createElement("div");
        item.style.padding = "8px 10px";
        item.style.marginBottom = "8px";
        item.style.borderRadius = "10px";
        item.style.backgroundColor = "#FFFFFF";
        item.style.border = "1px solid var(--tf-border-subtle)";

        const head = document.createElement("div");
        head.style.display = "flex";
        head.style.justifyContent = "space-between";
        head.style.fontSize = "12px";
        head.style.marginBottom = "4px";
        const auth = document.createElement("strong");
        auth.textContent = c.author;
        const tm = document.createElement("span");
        tm.style.color = "var(--tf-slate)";
        tm.textContent = c.time;
        head.appendChild(auth);
        head.appendChild(tm);
        item.appendChild(head);

        const body = document.createElement("p");
        body.style.margin = "0";
        body.style.fontSize = "13px";
        body.textContent = c.text;
        item.appendChild(body);
        commBox.appendChild(item);
    });

    const commentForm = document.createElement("form");
    commentForm.style.display = "flex";
    commentForm.style.gap = "8px";
    commentForm.style.marginTop = "8px";

    const commentInput = document.createElement("input");
    commentInput.type = "text";
    commentInput.className = "form-control";
    commentInput.placeholder = "Write an internal note...";
    commentInput.setAttribute("aria-label", "Write an internal note");

    const commentBtn = document.createElement("button");
    commentBtn.type = "submit";
    commentBtn.className = "btn-primary-forest";
    commentBtn.style.minHeight = "40px";
    commentBtn.textContent = "Post";

    commentForm.appendChild(commentInput);
    commentForm.appendChild(commentBtn);
    commentForm.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const text = commentInput.value.trim();
        if (!text) {
            return;
        }
        task.comments = task.comments || [];
        if (LIVE) {
            commentBtn.disabled = true;
            liveApi.addComment(task.id, text).then((created) => {
                task.comments.push(liveApi.toComment(created));
                renderTaskDrawerContent(task.id);
                showToast("Added comment");
            }).catch((error) => {
                commentBtn.disabled = false;
                showToast(error.message);
            });
            return;
        }
        task.comments.push({
            author: "Mostafa (MR)",
            time: "Just now",
            text
        });
        persistStore();
        renderTaskDrawerContent(task.id);
        showToast("Added internal comment");
    });

    commBox.appendChild(commentForm);
    dom.drawerContent.appendChild(commBox);
}

/* ======================================================================
   FLOATING MENU & CONFIRM DIALOG HELPERS
   ====================================================================== */
function closeFloatingMenu() {
    dom.floatingMenu.hidden = true;
    dom.floatingMenu.innerHTML = "";
}

function openFloatingMenu(anchorEl, items) {
    dom.floatingMenu.innerHTML = "";
    items.forEach((item) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "floating-menu-item";
        if (item.danger) {
            btn.classList.add("is-danger");
        }
        btn.textContent = item.label;
        btn.addEventListener("click", () => {
            closeFloatingMenu();
            item.action();
        });
        dom.floatingMenu.appendChild(btn);
    });

    dom.floatingMenu.hidden = false;
    const rect = anchorEl.getBoundingClientRect();
    const menuWidth = 200;
    const left = Math.min(window.innerWidth - menuWidth - 12, Math.max(12, rect.left));
    const top = Math.min(window.innerHeight - 200, rect.bottom + 6);
    dom.floatingMenu.style.left = `${left}px`;
    dom.floatingMenu.style.top = `${top}px`;
}

function openConfirmDialog(title, message, onAccept) {
    dom.confirmTitle.textContent = title;
    dom.confirmMessage.textContent = message;
    state.pendingConfirm = onAccept;
    dom.confirmDialog.showModal();
}

/* ======================================================================
   EVENT LISTENERS BINDING
   ====================================================================== */
function bindEvents() {
    // Synchronized Search Inputs
    const handleSearch = (val) => {
        state.filters.search = val;
        dom.filterSearch.value = val;
        state.page = 1;
        renderAll();
    };
    dom.filterSearch.addEventListener("input", (e) => handleSearch(e.target.value));

    // Filter Dropdowns
    dom.projectFilter.addEventListener("change", (e) => {
        state.filters.project = e.target.value;
        state.page = 1;
        renderAll();
    });
    dom.statusFilter.addEventListener("change", (e) => {
        state.filters.status = e.target.value;
        state.page = 1;
        renderAll();
    });
    dom.priorityFilter.addEventListener("change", (e) => {
        state.filters.priority = e.target.value;
        state.page = 1;
        renderAll();
    });
    dom.assigneeFilter.addEventListener("change", (e) => {
        state.filters.assignee = e.target.value;
        state.page = 1;
        renderAll();
    });
    dom.dueFilter.addEventListener("change", (e) => {
        state.filters.due = e.target.value;
        state.page = 1;
        renderAll();
    });
    dom.sortSelect.addEventListener("change", (e) => {
        state.filters.sort = e.target.value;
        state.page = 1;
        renderAll();
    });

    // Saved Views Selector
    dom.savedViewsSelect.addEventListener("change", (e) => {
        const chosen = e.target.value;
        if (chosen === "__save_new__") {
            dom.savedViewsSelect.value = state.activeViewId;
            dom.viewNameInput.value = "";
            dom.viewError.hidden = true;
            dom.viewDialog.showModal();
            dom.viewNameInput.focus();
            return;
        }
        const found = state.savedViews.find((v) => v.id === chosen);
        if (!found) {
            return;
        }
        state.activeViewId = found.id;
        state.filters = structuredClone(found.filters);
        syncFilterInputs();
        state.page = 1;
        renderAll();
        showToast(`Applied saved view "${found.name}"`);
    });

    // Save View Dialog Submit
    dom.viewForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = dom.viewNameInput.value.trim();
        if (!name) {
            dom.viewError.hidden = false;
            dom.viewNameInput.focus();
            return;
        }
        const newView = {
            id: `view-${Date.now()}`,
            name,
            filters: structuredClone(state.filters)
        };
        state.savedViews.push(newView);
        state.activeViewId = newView.id;
        persistStore();
        renderSavedViewsOptions();
        dom.viewDialog.close();
        showToast(`Saved view "${name}" in local demo state`);
    });
    document.querySelector("[data-close-view-dialog]").addEventListener("click", () => dom.viewDialog.close());

    // Reset Filters
    document.querySelectorAll("[data-reset-filters], [data-reset-all]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            state.activeViewId = "my-tasks";
            state.filters = {
                search: "",
                project: "all",
                status: "all",
                priority: "all",
                assignee: "all",
                due: "any",
                sort: "dueDateAsc"
            };
            state.page = 1;
            syncFilterInputs();
            renderAll();
            showToast("All filters reset");
        });
    });

    // View Mode Switcher (List vs Board)
    function syncViewSwitcherButtons() {
        document.querySelectorAll("[data-view-mode]").forEach((btn) => {
            const active = btn.dataset.viewMode === state.viewMode;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-pressed", String(active));
        });
    }
    document.querySelectorAll("[data-view-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
            state.viewMode = btn.dataset.viewMode;
            syncViewSwitcherButtons();
            renderAll();
        });
    });

    // Select All Checkbox
    dom.selectAllCheckbox.addEventListener("change", () => {
        const filtered = getFilteredTasks();
        const startIdx = (state.page - 1) * state.pageSize;
        const pageSlice = filtered.slice(startIdx, startIdx + state.pageSize);
        if (dom.selectAllCheckbox.checked) {
            pageSlice.forEach((t) => state.selectedIds.add(t.id));
        } else {
            pageSlice.forEach((t) => state.selectedIds.delete(t.id));
        }
        renderAll();
    });

    // Bulk Bar Actions
    document.querySelector("[data-bulk-status-btn]").addEventListener("click", (ev) => {
        ev.stopPropagation();
        openFloatingMenu(
            ev.currentTarget,
            STATUS_COLUMNS.map((st) => ({
                label: `Set Status: ${st}`,
                action: () => {
                    const count = state.selectedIds.size;
                    state.tasks.forEach((t) => {
                        if (state.selectedIds.has(t.id)) {
                            t.status = st;
                            t.updatedAt = new Date().toISOString();
                        }
                    });
                    persistStore();
                    renderAll();
                    showToast(`Updated ${count} tasks to ${st}`);
                }
            }))
        );
    });

    document.querySelector("[data-bulk-assign-btn]").addEventListener("click", (ev) => {
        ev.stopPropagation();
        openFloatingMenu(
            ev.currentTarget,
            MEMBERS.map((m) => ({
                label: `Assign to ${m.name} (${m.initials})`,
                action: () => {
                    const count = state.selectedIds.size;
                    state.tasks.forEach((t) => {
                        if (state.selectedIds.has(t.id) && !t.assigneeIds.includes(m.id)) {
                            t.assigneeIds.push(m.id);
                            t.updatedAt = new Date().toISOString();
                        }
                    });
                    persistStore();
                    renderAll();
                    showToast(`Assigned ${m.name} to ${count} tasks`);
                }
            }))
        );
    });

    document.querySelector("[data-bulk-archive-btn]").addEventListener("click", () => {
        if (state.selectedIds.size > 0) {
            requestArchiveTasks([...state.selectedIds]);
        }
    });

    document.querySelector("[data-bulk-clear-btn]").addEventListener("click", () => {
        state.selectedIds.clear();
        renderAll();
    });

    // Page Size Selector
    dom.pageSizeSelect.addEventListener("change", (e) => {
        state.pageSize = Number(e.target.value) || 8;
        state.page = 1;
        renderAll();
    });

    // Create / Edit Task Modal
    document.querySelector("[data-open-create]").addEventListener("click", () => location.assign("create.html"));
    document.querySelectorAll("[data-close-task-dialog]").forEach((btn) => {
        btn.addEventListener("click", () => dom.taskDialog.close());
    });

    document.querySelector("[data-add-subtask-btn]").addEventListener("click", () => {
        const title = dom.newSubtaskInput.value.trim();
        if (!title) {
            return;
        }
        state.draftSubtasks.push({
            id: `st-${Date.now()}`,
            title,
            done: false
        });
        dom.newSubtaskInput.value = "";
        renderDraftSubtasks();
    });

    dom.taskForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = dom.formTitle.value.trim();
        if (title.length < 3) {
            dom.formTitle.setAttribute("aria-invalid", "true");
            dom.titleError.hidden = false;
            dom.formTitle.focus();
            return;
        }

        const existingId = dom.formId.value;
        const now = new Date().toISOString();

        if (existingId) {
            const target = state.tasks.find((t) => t.id === existingId);
            if (target) {
                target.title = title;
                target.description = dom.formDesc.value.trim();
                target.projectId = dom.formProject.value;
                target.status = dom.formStatus.value;
                target.priority = dom.formPriority.value;
                target.dueDate = dom.formDue.value;
                target.assigneeIds = [...state.draftAssignees];
                target.subtasks = structuredClone(state.draftSubtasks);
                target.updatedAt = now;
                showToast(`Saved changes to "${title}"`);
            }
        } else {
            const newTask = {
                id: `task-${Date.now()}`,
                title,
                description: dom.formDesc.value.trim(),
                projectId: dom.formProject.value,
                status: dom.formStatus.value,
                priority: dom.formPriority.value,
                assigneeIds: [...state.draftAssignees],
                dueDate: dom.formDue.value || (LIVE ? "" : "2026-11-25"),
                subtasks: structuredClone(state.draftSubtasks),
                trackedMinutes: 0,
                comments: [],
                createdAt: now,
                updatedAt: now,
                isArchived: false
            };
            state.tasks.unshift(newTask);
            state.page = 1;
            showToast(`Created task "${title}"`);
        }

        persistStore();
        dom.taskDialog.close();
        renderAll();
    });

    // Confirmation Dialog
    document.querySelectorAll("[data-confirm-cancel]").forEach((btn) => {
        btn.addEventListener("click", () => {
            state.pendingConfirm = null;
            dom.confirmDialog.close();
        });
    });
    document.querySelector("[data-confirm-accept]").addEventListener("click", () => {
        if (typeof state.pendingConfirm === "function") {
            state.pendingConfirm();
        }
        state.pendingConfirm = null;
        dom.confirmDialog.close();
    });

    // Task Details Drawer Controls
    dom.drawerBackdrop.addEventListener("click", closeTaskDrawer);
    document.querySelector("[data-close-drawer]").addEventListener("click", closeTaskDrawer);
    document.querySelector("[data-drawer-edit-btn]").addEventListener("click", () => {
        const id = state.activeDrawerTaskId;
        closeTaskDrawer();
        if (id) {
            openTaskModal(id);
        }
    });

    // Global Dismiss for Floating Popover & Escape Key
    document.addEventListener("click", () => closeFloatingMenu());
    document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") {
            closeFloatingMenu();
            if (state.activeDrawerTaskId) {
                closeTaskDrawer();
            }
        }
    });
}

function syncFilterInputs() {
    dom.filterSearch.value = state.filters.search;
    dom.projectFilter.value = state.filters.project;
    dom.statusFilter.value = state.filters.status;
    dom.priorityFilter.value = state.filters.priority;
    dom.assigneeFilter.value = state.filters.assignee;
    dom.dueFilter.value = state.filters.due;
    dom.sortSelect.value = state.filters.sort;
    dom.savedViewsSelect.value = state.activeViewId;
}

/* ======================================================================
   INITIALIZE APPLICATION
   ====================================================================== */
function init() {

    populateSelectControls();
    bindEvents();
    renderAll();
}

init();
