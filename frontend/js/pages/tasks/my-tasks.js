/**
 * TaskFlow — page script (02-my-tasks).
 */

/* ======================================================================
   1. STATE, SEED DATA & SAFE STORAGE (With Fallback When Blocked)
   ====================================================================== */
import { isApiMode } from "../../api/client.js";

/* API mode: the signed-in user's tasks come from GET /tasks/mine (see services/api/tasks-mine-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/tasks-mine-live.js") : null;
const LIVE = liveApi ? await liveApi.loadMyTasksData() : null;

const STORAGE_KEY = "taskflow.mytasks.standalone.v1";
const REFERENCE_TODAY_ISO = LIVE ? new Date().toISOString().slice(0, 10) : "2026-11-23";
const CURRENT_USER_ID = LIVE ? LIVE.userId : "user-mr";

let PROJECTS = {
    "proj-restaurant": { id: "proj-restaurant", name: "Restaurant Website" },
    "proj-menu": { id: "proj-menu", name: "Menu Design" },
    "proj-globiq": { id: "proj-globiq", name: "Globiq MVP" }
};

if (LIVE) {
    PROJECTS = Object.fromEntries(LIVE.projects.map((project) => [project.id, project]));
}

const STATUS_CYCLE = ["To Do", "In Progress", "In Review", "Completed"];

const SEED_TASKS = [
    {
        id: "t-1",
        projectId: "proj-restaurant",
        title: "Finalize homepage design",
        description: "Review hero hierarchy, button contrast, and mobile layout.",
        status: "In Review",
        priority: "High",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-23",
        isArchived: false
    },
    {
        id: "t-2",
        projectId: "proj-restaurant",
        title: "Update menu section content",
        description: "Update dish descriptions and pricing blocks.",
        status: "In Progress",
        priority: "Medium",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-23",
        isArchived: false
    },
    {
        id: "t-3",
        projectId: "proj-menu",
        title: "Address client feedback (V1)",
        description: "Apply typography refinements requested on draft V1.",
        status: "To Do",
        priority: "High",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-21",
        isArchived: false
    },
    {
        id: "t-4",
        projectId: "proj-restaurant",
        title: "Create delivery package (V2)",
        description: "Prepare final assets and style handoff notes.",
        status: "To Do",
        priority: "Medium",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-24",
        isArchived: false
    },
    {
        id: "t-5",
        projectId: "proj-menu",
        title: "Design brand asset variants",
        description: "Create horizontal and square lockups.",
        status: "In Progress",
        priority: "High",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-26",
        isArchived: false
    },
    {
        id: "t-6",
        projectId: "proj-globiq",
        title: "Set up client review access",
        description: "Share preview link and review checklist.",
        status: "To Do",
        priority: "Low",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-27",
        isArchived: false
    },
    {
        id: "t-7",
        projectId: "proj-restaurant",
        title: "Audit header navigation spacing",
        description: "Checked alignment across desktop and tablet widths.",
        status: "Completed",
        priority: "Medium",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-20",
        isArchived: false
    },
    {
        id: "t-8",
        projectId: "proj-globiq",
        title: "Verify color contrast tokens",
        description: "Confirmed high-contrast text on light cards.",
        status: "Completed",
        priority: "High",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-19",
        isArchived: false
    },
    {
        id: "t-9",
        projectId: "proj-menu",
        title: "Clean up SVG vector paths",
        description: "Normalized stroke widths across line icons.",
        status: "Completed",
        priority: "Low",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-18",
        isArchived: false
    },
    {
        id: "t-10",
        projectId: "proj-restaurant",
        title: "Confirm footer link structure",
        description: "Validated keyboard focus order on footer controls.",
        status: "Completed",
        priority: "Medium",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-17",
        isArchived: false
    },
    {
        id: "t-11",
        projectId: "proj-globiq",
        title: "Draft sprint milestone notes",
        description: "Summarized deliverables for client sign-off.",
        status: "Completed",
        priority: "High",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-16",
        isArchived: false
    },
    {
        id: "t-12",
        projectId: "proj-menu",
        title: "Export print-ready PDF proofs",
        description: "Generated proof sheets for review.",
        status: "Completed",
        priority: "Low",
        assigneeIds: ["user-mr"],
        dueDate: "2026-11-15",
        isArchived: false
    }
];

function cloneSeedTasks() {
    return JSON.parse(JSON.stringify(SEED_TASKS));
}

function loadTasks() {
    if (LIVE) {
        return LIVE.tasks;
    }
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return cloneSeedTasks();
        }
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.tasks)) {
            return cloneSeedTasks();
        }
        return parsed.tasks;
    } catch {
        return cloneSeedTasks();
    }
}

const sync = LIVE ? liveApi.createMineSync({
    onError: async (error) => {
        showToast(error?.message || "Could not save the change. Reloading from the server.");
        const fresh = await liveApi.loadMyTasksData().catch(() => null);
        if (fresh) {
            state.tasks = fresh.tasks;
            sync.reset(state.tasks);
            render();
        }
    }
}) : null;

function saveTasks(tasks) {
    if (sync) {
        sync.push(tasks);
        return;
    }
    try {
        window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ version: 1, tasks })
        );
    } catch {
        /* Fallback cleanly to in-memory state when storage is blocked */
    }
}

const state = {
    tasks: loadTasks(),
    activeTab: "today",
    searchQuery: "",
    projectFilter: "all",
    priorityFilter: "all",
    editingTaskId: null,
    pendingDeleteId: null,
    submitting: false
};

/* ======================================================================
   2. SELECTORS & DATE HELPERS
   ====================================================================== */
function getDateBucket(task) {
    if (task.status === "Completed") {
        return "completed";
    }
    if (!task.dueDate) {
        return "upcoming";
    }
    if (task.dueDate < REFERENCE_TODAY_ISO) {
        return "overdue";
    }
    if (task.dueDate === REFERENCE_TODAY_ISO) {
        return "today";
    }
    return "upcoming";
}

function formatDateLabel(isoDate) {
    if (!isoDate) {
        return "No due date";
    }
    const parts = isoDate.split("-").map(Number);
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return dt.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC"
    });
}

function getMyTasks() {
    return state.tasks.filter(
        (t) => !t.isArchived && t.assigneeIds.includes(CURRENT_USER_ID)
    );
}

function getCounts(tasks) {
    const counts = { today: 0, upcoming: 0, overdue: 0, completed: 0 };
    for (const task of tasks) {
        counts[getDateBucket(task)] += 1;
    }
    return counts;
}

function getFilteredTasks(tasks) {
    const q = state.searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
        if (state.projectFilter !== "all" && task.projectId !== state.projectFilter) {
            return false;
        }
        if (state.priorityFilter !== "all" && task.priority !== state.priorityFilter) {
            return false;
        }
        if (q) {
            const projName = (PROJECTS[task.projectId]?.name || "").toLowerCase();
            if (!task.title.toLowerCase().includes(q) && !projName.includes(q)) {
                return false;
            }
        }
        return true;
    });
}

/* ======================================================================
   3. DOM REFERENCES & SAFE SVG HELPERS
   ====================================================================== */
const dom = {
    sidebar: document.getElementById("appSidebar"),
    sidebarNav: document.getElementById("sidebarNav"),
    mobileMenuBtn: document.getElementById("mobileMenuBtn"),
    backdrop: document.getElementById("backdropOverlay"),
    workspaceSwitcherBtn: document.getElementById("workspaceSwitcherBtn"),
    workspaceMenu: document.getElementById("workspaceMenu"),
    currentWorkspaceName: document.getElementById("currentWorkspaceName"),
    currentWorkspaceRole: document.getElementById("currentWorkspaceRole"),
    globalSearchInput: document.getElementById("globalSearchInput"),
    taskSearchInput: document.getElementById("taskSearchInput"),
    projectFilterSelect: document.getElementById("projectFilterSelect"),
    priorityFilterSelect: document.getElementById("priorityFilterSelect"),
    taskGroupsContainer: document.getElementById("taskGroupsContainer"),
    focusTodayList: document.getElementById("focusTodayList"),
    upcomingDeadlinesList: document.getElementById("upcomingDeadlinesList"),
    statDueToday: document.getElementById("statDueToday"),
    statUpcoming: document.getElementById("statUpcoming"),
    statOverdue: document.getElementById("statOverdue"),
    statCompleted: document.getElementById("statCompleted"),
    tabCountToday: document.getElementById("tabCountToday"),
    tabCountUpcoming: document.getElementById("tabCountUpcoming"),
    tabCountOverdue: document.getElementById("tabCountOverdue"),
    tabCountCompleted: document.getElementById("tabCountCompleted"),
    drawer: document.getElementById("taskDrawer"),
    drawerModeLabel: document.getElementById("drawerModeLabel"),
    drawerHeading: document.getElementById("drawerHeading"),
    taskForm: document.getElementById("taskForm"),
    fieldTitle: document.getElementById("fieldTitle"),
    fieldProject: document.getElementById("fieldProject"),
    fieldDueDate: document.getElementById("fieldDueDate"),
    fieldStatus: document.getElementById("fieldStatus"),
    fieldPriority: document.getElementById("fieldPriority"),
    fieldDescription: document.getElementById("fieldDescription"),
    errorTitle: document.getElementById("errorTitle"),
    errorDueDate: document.getElementById("errorDueDate"),
    drawerDeleteBtn: document.getElementById("drawerDeleteBtn"),
    confirmDialog: document.getElementById("confirmDialog"),
    toastRegion: document.getElementById("toastRegion"),
    notificationsBtn: document.getElementById("notificationsBtn"),
    notificationsPopover: document.getElementById("notificationsPopover"),
    notificationDot: document.getElementById("notificationDot"),
    userMenuBtn: document.getElementById("userMenuBtn"),
    userPopover: document.getElementById("userPopover")
};

if (LIVE) {
    /* The project lists in the HTML are demo projects: replace them with the workspace's projects. */
    const option = (value, label) => Object.assign(document.createElement("option"), { value, textContent: label });
    dom.projectFilterSelect.replaceChildren(option("all", "Project: All"), ...LIVE.projects.map((project) => option(project.id, `Project: ${project.name}`)));
    dom.fieldProject.replaceChildren(...LIVE.projects.map((project) => option(project.id, project.name)));
    sync.reset(state.tasks);
}

function makeIcon(symbolId, w = 16, h = 16) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", String(w));
    svg.setAttribute("height", String(h));
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `#${symbolId}`);
    svg.appendChild(use);
    return svg;
}

function showToast(msg) {
    const pill = document.createElement("div");
    pill.className = "toast-pill";
    pill.appendChild(makeIcon("icon-check-circle", 17, 17));
    const span = document.createElement("span");
    span.textContent = msg;
    pill.appendChild(span);
    dom.toastRegion.appendChild(pill);
    window.setTimeout(() => pill.remove(), 3000);
}

function statusBadgeClass(status) {
    if (status === "In Review") return "status-in-review";
    if (status === "In Progress") return "status-in-progress";
    if (status === "Completed") return "status-completed";
    return "status-todo";
}

function createPriorityBadge(priority) {
    const el = document.createElement("span");
    if (priority === "High") {
        el.className = "badge-pill priority-high";
        el.appendChild(makeIcon("icon-chevrons-up", 13, 13));
    } else if (priority === "Medium") {
        el.className = "badge-pill priority-medium";
        el.appendChild(makeIcon("icon-chevrons-up", 13, 13));
    } else {
        el.className = "badge-pill priority-low";
        el.appendChild(makeIcon("icon-arrow-down", 13, 13));
    }
    const text = document.createElement("span");
    text.textContent = priority;
    el.appendChild(text);
    return el;
}

/* ======================================================================
   4. RENDER FUNCTIONS
   ====================================================================== */
function renderStatsAndTabs(myTasks) {
    const c = getCounts(myTasks);
    dom.statDueToday.textContent = String(c.today);
    dom.statUpcoming.textContent = String(c.upcoming);
    dom.statOverdue.textContent = String(c.overdue);
    dom.statCompleted.textContent = String(c.completed);

    dom.tabCountToday.textContent = String(c.today);
    dom.tabCountUpcoming.textContent = String(c.upcoming);
    dom.tabCountOverdue.textContent = String(c.overdue);
    dom.tabCountCompleted.textContent = String(c.completed);

    document.querySelectorAll(".task-tab").forEach((tab) => {
        const active = tab.dataset.tab === state.activeTab;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
    });

    document.querySelectorAll(".stat-card").forEach((card) => {
        card.classList.toggle("is-selected", card.dataset.statFilter === state.activeTab);
    });
}

function createTaskRow(task) {
    const li = document.createElement("li");
    li.className = "task-row";
    if (task.status === "Completed") {
        li.classList.add("is-completed");
    }

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = task.status === "Completed";
    checkbox.setAttribute("aria-label", `Toggle completion for ${task.title}`);
    checkbox.addEventListener("change", () => toggleComplete(task.id));
    li.appendChild(checkbox);

    const mainCell = document.createElement("div");
    mainCell.className = "task-main-cell";

    const titleBtn = document.createElement("button");
    titleBtn.type = "button";
    titleBtn.className = "task-title-btn";
    titleBtn.textContent = task.title;
    titleBtn.addEventListener("click", () => openDrawer(task.id));
    mainCell.appendChild(titleBtn);

    const proj = PROJECTS[task.projectId] || { id: task.projectId, name: "Project" };
    const projBtn = document.createElement("button");
    projBtn.type = "button";
    projBtn.className = "task-project-btn";
    projBtn.appendChild(makeIcon("icon-folder", 13, 13));
    const projText = document.createElement("span");
    projText.textContent = proj.name;
    projBtn.appendChild(projText);
    projBtn.addEventListener("click", () => setProjectFilter(proj.id));
    mainCell.appendChild(projBtn);

    li.appendChild(mainCell);

    const statusBtn = document.createElement("button");
    statusBtn.type = "button";
    statusBtn.className = `badge-pill ${statusBadgeClass(task.status)}`;
    statusBtn.textContent = task.status;
    statusBtn.title = "Click to cycle status";
    statusBtn.addEventListener("click", () => cycleStatus(task.id));
    li.appendChild(statusBtn);

    li.appendChild(createPriorityBadge(task.priority));

    const dueCell = document.createElement("div");
    dueCell.className = "task-due-cell";
    if (getDateBucket(task) === "overdue") {
        dueCell.classList.add("is-overdue");
    }
    dueCell.appendChild(makeIcon("icon-calendar", 14, 14));
    const dueLabel = document.createElement("span");
    dueLabel.textContent = formatDateLabel(task.dueDate);
    dueCell.appendChild(dueLabel);
    li.appendChild(dueCell);

    const moreBtn = document.createElement("button");
    moreBtn.type = "button";
    moreBtn.className = "row-more-btn";
    moreBtn.setAttribute("aria-label", `Actions for ${task.title}`);
    moreBtn.setAttribute("aria-expanded", "false");
    moreBtn.appendChild(makeIcon("icon-more-vertical", 16, 16));

    const menu = document.createElement("div");
    menu.className = "row-dropdown";
    menu.setAttribute("role", "menu");

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "row-dropdown-item";
    editBtn.textContent = "Edit / Details";
    editBtn.addEventListener("click", () => {
        closeMenus();
        openDrawer(task.id);
    });

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "row-dropdown-item";
    toggleBtn.textContent = task.status === "Completed" ? "Mark Incomplete" : "Mark Complete";
    toggleBtn.addEventListener("click", () => {
        closeMenus();
        toggleComplete(task.id);
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "row-dropdown-item row-dropdown-item--danger";
    delBtn.textContent = "Delete Task";
    delBtn.addEventListener("click", () => {
        closeMenus();
        openDeleteConfirm(task.id);
    });

    menu.append(editBtn, toggleBtn, delBtn);

    moreBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = menu.classList.contains("is-open");
        closeMenus();
        if (!open) {
            menu.classList.add("is-open");
            moreBtn.setAttribute("aria-expanded", "true");
        }
    });

    li.append(moreBtn, menu);
    return li;
}

function renderTaskGroups(filtered) {
    dom.taskGroupsContainer.replaceChildren();

    const groups = {
        today: filtered.filter((t) => getDateBucket(t) === "today"),
        overdue: filtered.filter((t) => getDateBucket(t) === "overdue"),
        upcoming: filtered.filter((t) => getDateBucket(t) === "upcoming"),
        completed: filtered.filter((t) => getDateBucket(t) === "completed")
    };

    let sections = [];
    if (state.activeTab === "today") {
        sections = [
            {
                title: `Today — ${formatDateLabel(REFERENCE_TODAY_ISO)} (${groups.today.length})`,
                cls: "task-group-header--today",
                items: groups.today
            },
            {
                title: `Overdue (${groups.overdue.length})`,
                cls: "task-group-header--overdue",
                items: groups.overdue
            },
            {
                title: `Upcoming (${groups.upcoming.length})`,
                cls: "task-group-header--upcoming",
                items: groups.upcoming
            }
        ];
    } else if (state.activeTab === "upcoming") {
        sections = [{
            title: `Upcoming (${groups.upcoming.length})`,
            cls: "task-group-header--upcoming",
            items: groups.upcoming
        }];
    } else if (state.activeTab === "overdue") {
        sections = [{
            title: `Overdue (${groups.overdue.length})`,
            cls: "task-group-header--overdue",
            items: groups.overdue
        }];
    } else {
        sections = [{
            title: `Completed (${groups.completed.length})`,
            cls: "task-group-header--completed",
            items: groups.completed
        }];
    }

    const visibleCount = sections.reduce((sum, s) => sum + s.items.length, 0);
    if (visibleCount === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-state";

        const iconBox = document.createElement("div");
        iconBox.className = "empty-state-icon";
        iconBox.appendChild(makeIcon("icon-check-square", 22, 22));

        const h3 = document.createElement("h3");
        h3.className = "empty-state-title";
        h3.textContent = "No tasks match this view";

        const p = document.createElement("p");
        p.className = "empty-state-desc";
        p.textContent = "Clear active filters or create a new task assigned to you.";

        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "btn-secondary-subtle";
        resetBtn.textContent = "Clear Filters";
        resetBtn.addEventListener("click", clearFilters);

        empty.append(iconBox, h3, p, resetBtn);
        dom.taskGroupsContainer.appendChild(empty);
        return;
    }

    for (const sec of sections) {
        if (sec.items.length === 0) continue;
        const grp = document.createElement("div");
        grp.className = "task-group";

        const hdr = document.createElement("div");
        hdr.className = `task-group-header ${sec.cls}`;
        hdr.textContent = sec.title;
        grp.appendChild(hdr);

        const ul = document.createElement("ul");
        ul.className = "task-list";
        for (const t of sec.items) {
            ul.appendChild(createTaskRow(t));
        }
        grp.appendChild(ul);
        dom.taskGroupsContainer.appendChild(grp);
    }
}

function renderFocusToday(myTasks) {
    dom.focusTodayList.replaceChildren();
    const todayList = myTasks.filter((t) => t.dueDate === REFERENCE_TODAY_ISO);

    if (todayList.length === 0) {
        const p = document.createElement("p");
        p.style.fontSize = "13px";
        p.style.color = "var(--tf-slate)";
        p.textContent = "No tasks scheduled for today.";
        dom.focusTodayList.appendChild(p);
        return;
    }

    for (const task of todayList) {
        const item = document.createElement("div");
        item.className = "focus-item";
        if (task.status === "Completed") item.classList.add("is-done");

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "task-checkbox";
        cb.id = `focus-cb-${task.id}`;
        cb.checked = task.status === "Completed";
        cb.addEventListener("change", () => toggleComplete(task.id));

        const lbl = document.createElement("label");
        lbl.className = "focus-item-label";
        lbl.htmlFor = `focus-cb-${task.id}`;
        lbl.textContent = task.title;

        item.append(cb, lbl);
        dom.focusTodayList.appendChild(item);
    }
}

function renderUpcomingDeadlines(myTasks) {
    dom.upcomingDeadlinesList.replaceChildren();
    const upcoming = myTasks
        .filter((t) => getDateBucket(t) === "upcoming")
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 3);

    if (upcoming.length === 0) {
        const p = document.createElement("p");
        p.style.fontSize = "13px";
        p.style.color = "var(--tf-slate)";
        p.textContent = "No upcoming deadlines.";
        dom.upcomingDeadlinesList.appendChild(p);
        return;
    }

    for (const task of upcoming) {
        const proj = PROJECTS[task.projectId] || { name: "Project" };
        const row = document.createElement("div");
        row.className = "deadline-item";

        const col = document.createElement("div");
        col.className = "deadline-marker-col";
        const dot = document.createElement("span");
        dot.className = "deadline-dot";
        const line = document.createElement("span");
        line.className = "deadline-line";
        col.append(dot, line);

        const body = document.createElement("div");
        body.className = "deadline-body";

        const dateEl = document.createElement("div");
        dateEl.className = "deadline-date";
        dateEl.textContent = formatDateLabel(task.dueDate);

        const titleBtn = document.createElement("button");
        titleBtn.type = "button";
        titleBtn.className = "deadline-title";
        titleBtn.textContent = task.title;
        titleBtn.addEventListener("click", () => openDrawer(task.id));

        const projRow = document.createElement("div");
        projRow.className = "deadline-project";
        projRow.appendChild(makeIcon("icon-folder", 12, 12));
        const pName = document.createElement("span");
        pName.textContent = proj.name;
        projRow.appendChild(pName);

        body.append(dateEl, titleBtn, projRow);
        row.append(col, body);
        dom.upcomingDeadlinesList.appendChild(row);
    }
}

function render() {
    const myTasks = getMyTasks();
    const filtered = getFilteredTasks(myTasks);
    renderStatsAndTabs(myTasks);
    renderTaskGroups(filtered);
    renderFocusToday(myTasks);
    renderUpcomingDeadlines(myTasks);
}

/* ======================================================================
   5. MUTATIONS, DRAWER & CONFIRMATION DIALOG
   ====================================================================== */
function toggleComplete(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    task.status = task.status === "Completed" ? "In Progress" : "Completed";
    saveTasks(state.tasks);
    render();
    showToast(task.status === "Completed" ? `Completed "${task.title}"` : `Reopened "${task.title}"`);
}

function cycleStatus(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    const idx = STATUS_CYCLE.indexOf(task.status);
    task.status = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    saveTasks(state.tasks);
    render();
    showToast(`Status: ${task.status}`);
}

function setProjectFilter(projectId) {
    state.projectFilter = projectId;
    dom.projectFilterSelect.value = projectId;
    render();
}

function clearFilters() {
    state.searchQuery = "";
    state.projectFilter = "all";
    state.priorityFilter = "all";
    dom.taskSearchInput.value = "";
    if (dom.globalSearchInput) { dom.globalSearchInput.value = ""; }
    dom.projectFilterSelect.value = "all";
    dom.priorityFilterSelect.value = "all";
    render();
}

function clearErrors() {
    dom.errorTitle.textContent = "";
    dom.errorDueDate.textContent = "";
    dom.fieldTitle.removeAttribute("aria-invalid");
    dom.fieldDueDate.removeAttribute("aria-invalid");
}

async function openDrawer(taskId = null) {
    clearErrors();
    state.editingTaskId = taskId;

    if (taskId) {
        const task = state.tasks.find((t) => t.id === taskId);
        if (!task) return;
        if (LIVE) {
            await liveApi.loadDescription(task, sync).catch((error) => showToast(error.message));
        }
        dom.drawerModeLabel.textContent = "Edit Task";
        dom.drawerHeading.textContent = task.title;
        dom.fieldTitle.value = task.title;
        dom.fieldProject.value = task.projectId;
        dom.fieldDueDate.value = task.dueDate;
        dom.fieldStatus.value = task.status;
        dom.fieldPriority.value = task.priority;
        dom.fieldDescription.value = task.description || "";
        dom.drawerDeleteBtn.style.display = "inline-flex";
    } else {
        dom.drawerModeLabel.textContent = "New Task";
        dom.drawerHeading.textContent = "Create Task";
        dom.fieldTitle.value = "";
        dom.fieldProject.value = LIVE ? (LIVE.projects[0]?.id ?? "") : "proj-restaurant";
        dom.fieldDueDate.value = REFERENCE_TODAY_ISO;
        dom.fieldStatus.value = "To Do";
        dom.fieldPriority.value = "Medium";
        dom.fieldDescription.value = "";
        dom.drawerDeleteBtn.style.display = "none";
    }

    dom.drawer.classList.add("is-open");
    dom.backdrop?.classList.add("is-visible");
    window.setTimeout(() => dom.fieldTitle.focus(), 40);
}

function closeDrawer() {
    dom.drawer.classList.remove("is-open");
    dom.backdrop?.classList.remove("is-visible");
    dom.sidebar?.classList.remove("is-mobile-open");
    state.editingTaskId = null;
}

function validateForm() {
    clearErrors();
    let firstInvalid = null;

    if (dom.fieldTitle.value.trim().length < 2) {
        dom.errorTitle.textContent = "Task title is required.";
        dom.fieldTitle.setAttribute("aria-invalid", "true");
        firstInvalid = firstInvalid || dom.fieldTitle;
    }

    if (!dom.fieldDueDate.value) {
        dom.errorDueDate.textContent = "Due date is required.";
        dom.fieldDueDate.setAttribute("aria-invalid", "true");
        firstInvalid = firstInvalid || dom.fieldDueDate;
    }

    if (firstInvalid) {
        firstInvalid.focus();
        return false;
    }
    return true;
}

function handleSaveTask(e) {
    e.preventDefault();
    if (state.submitting || !validateForm()) return;
    state.submitting = true;

    const data = {
        title: dom.fieldTitle.value.trim(),
        projectId: dom.fieldProject.value,
        dueDate: dom.fieldDueDate.value,
        status: dom.fieldStatus.value,
        priority: dom.fieldPriority.value,
        description: dom.fieldDescription.value.trim()
    };

    if (state.editingTaskId) {
        const target = state.tasks.find((t) => t.id === state.editingTaskId);
        if (target) {
            Object.assign(target, data);
            showToast(`Updated "${target.title}"`);
        }
    } else {
        state.tasks.unshift({
            id: `t-${Date.now()}`,
            assigneeIds: [CURRENT_USER_ID],
            isArchived: false,
            ...data
        });
        showToast(`Created "${data.title}"`);
    }

    saveTasks(state.tasks);
    state.submitting = false;
    closeDrawer();
    render();
}

function openDeleteConfirm(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    state.pendingDeleteId = taskId;
    document.getElementById("confirmDialogDesc").textContent =
        `Remove "${task.title}" from your local My Tasks list?`;
    if (typeof dom.confirmDialog.showModal === "function") {
        dom.confirmDialog.showModal();
    }
}

function handleConfirmDelete() {
    if (!state.pendingDeleteId) return;
    const task = state.tasks.find((t) => t.id === state.pendingDeleteId);
    if (task) {
        task.isArchived = true;
        saveTasks(state.tasks);
        showToast(`Removed "${task.title}"`);
    }
    state.pendingDeleteId = null;
    dom.confirmDialog.close();
    closeDrawer();
    render();
}

/* ======================================================================
   6. NAVIGATION & EVENT LISTENERS
   ====================================================================== */
function closeMenus() {
    document.querySelectorAll(".row-dropdown.is-open").forEach((m) => m.classList.remove("is-open"));
    document.querySelectorAll(".row-more-btn").forEach((b) => b.setAttribute("aria-expanded", "false"));
    dom.notificationsPopover?.classList.remove("is-open");
    dom.userPopover?.classList.remove("is-open");
    dom.workspaceMenu?.classList.remove("is-open");
}

function bindEvents() {
    dom.sidebarNav?.addEventListener("click", (e) => {
        const btn = e.target.closest(".nav-item");
        if (!btn) return;
        document.querySelectorAll(".nav-item").forEach((n) => {
            n.classList.remove("is-active");
            n.removeAttribute("aria-current");
        });
        btn.classList.add("is-active");
        btn.setAttribute("aria-current", "page");
        const name = btn.textContent.trim();
        document.getElementById("breadcrumbCurrent").textContent =
            btn.dataset.nav === "tasks" ? "My Tasks" : name;
        dom.sidebar.classList.remove("is-mobile-open");
        dom.backdrop.classList.remove("is-visible");
    });

    dom.mobileMenuBtn?.addEventListener("click", () => {
        dom.sidebar.classList.add("is-mobile-open");
        dom.backdrop.classList.add("is-visible");
    });

    dom.backdrop.addEventListener("click", () => {
        closeDrawer();
        closeMenus();
    });

    dom.workspaceSwitcherBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = dom.workspaceMenu.classList.contains("is-open");
        closeMenus();
        if (!open) dom.workspaceMenu.classList.add("is-open");
    });

    dom.workspaceMenu?.addEventListener("click", (e) => {
        const opt = e.target.closest(".workspace-option");
        if (!opt) return;
        dom.currentWorkspaceName.textContent = opt.dataset.wsName;
        dom.currentWorkspaceRole.textContent = opt.dataset.wsRole;
        document.querySelectorAll(".workspace-option").forEach((o) => o.classList.remove("is-selected"));
        opt.classList.add("is-selected");
        closeMenus();
        showToast(`Workspace: ${opt.dataset.wsName}`);
    });

    dom.notificationsBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = dom.notificationsPopover.classList.contains("is-open");
        closeMenus();
        if (!open) dom.notificationsPopover.classList.add("is-open");
    });

    document.getElementById("markReadBtn")?.addEventListener("click", () => {
        dom.notificationDot.style.display = "none";
        closeMenus();
    });

    dom.userMenuBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = dom.userPopover.classList.contains("is-open");
        closeMenus();
        if (!open) dom.userPopover.classList.add("is-open");
    });

    document.getElementById("resetDemoBtn")?.addEventListener("click", () => {
        state.tasks = cloneSeedTasks();
        saveTasks(state.tasks);
        clearFilters();
        state.activeTab = "today";
        closeMenus();
        render();
        showToast("Demo tasks reset");
    });

    document.querySelectorAll(".task-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            state.activeTab = tab.dataset.tab;
            render();
        });
    });

    document.querySelectorAll(".stat-card").forEach((card) => {
        card.addEventListener("click", () => {
            state.activeTab = card.dataset.statFilter;
            render();
        });
    });

    dom.taskSearchInput.addEventListener("input", (e) => {
        state.searchQuery = e.target.value;
        dom.globalSearchInput.value = e.target.value;
        render();
    });

    dom.globalSearchInput?.addEventListener("input", (e) => {
        state.searchQuery = e.target.value;
        dom.taskSearchInput.value = e.target.value;
        render();
    });

    dom.projectFilterSelect.addEventListener("change", (e) => {
        state.projectFilter = e.target.value;
        render();
    });

    dom.priorityFilterSelect.addEventListener("change", (e) => {
        state.priorityFilter = e.target.value;
        render();
    });

    document.getElementById("openNewTaskBtn").addEventListener("click", () => openDrawer(null));
    document.getElementById("closeDrawerBtn").addEventListener("click", closeDrawer);
    document.getElementById("cancelDrawerBtn").addEventListener("click", closeDrawer);
    dom.taskForm.addEventListener("submit", handleSaveTask);

    dom.drawerDeleteBtn.addEventListener("click", () => {
        if (state.editingTaskId) openDeleteConfirm(state.editingTaskId);
    });

    document.getElementById("confirmCancelBtn").addEventListener("click", () => {
        state.pendingDeleteId = null;
        dom.confirmDialog.close();
    });

    document.getElementById("confirmAcceptBtn").addEventListener("click", handleConfirmDelete);

    document.getElementById("viewCalendarBtn").addEventListener("click", () => {
        location.assign("../calendar/index.html");
    });

    document.getElementById("breadcrumbTasksBtn")?.addEventListener("click", () => {
        const tBtn = dom.sidebarNav.querySelector('[data-nav="tasks"]');
        if (tBtn) tBtn.click();
        clearFilters();
    });

    document.addEventListener("click", () => closeMenus());
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeMenus();
            closeDrawer();
        }
    });
}

bindEvents();
render();
