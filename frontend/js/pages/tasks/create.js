/**
 * TaskFlow — page script (04-create-task).
 */

import { isApiMode } from "../../api/client.js";

/* API mode: projects, members and the create call come from the backend (services/api/tasks-create-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/tasks-create-live.js") : null;
const LIVE = liveApi ? await liveApi.loadCreateData() : null;

const STORAGE_KEY = "taskflow.preview.tasks.v1";
const DRAFT_STORAGE_KEY = "taskflow.preview.draft.v1";

let PROJECTS = [
    {
        id: "proj-restaurant",
        name: "Restaurant Website",
        description: "Design and develop a modern, responsive website for the restaurant.",
        dueDateLabel: "Dec 15, 2026",
        dueDateIso: "2026-12-15",
        memberIds: ["usr-as", "usr-mk", "usr-ra", "usr-yh", "usr-nm"]
    },
    {
        id: "proj-mobile-menu",
        name: "Mobile Menu & Booking",
        description: "Build interactive menu browsing, table booking, and seasonal specials.",
        dueDateLabel: "Jan 20, 2027",
        dueDateIso: "2027-01-20",
        memberIds: ["usr-as", "usr-mk", "usr-yh"]
    }
];

let MEMBERS = [
    { id: "usr-as", name: "Alaa Salem", initials: "AS", tone: "sage", avatarClass: "summary-avatar--as" },
    { id: "usr-mk", name: "Maya Khan", initials: "MK", tone: "lavender", avatarClass: "summary-avatar--mk" },
    { id: "usr-ra", name: "Rami Adel", initials: "RA", tone: "sage", avatarClass: "summary-avatar--ra" },
    { id: "usr-yh", name: "Youssef Hassan", initials: "YH", tone: "sage", avatarClass: "summary-avatar--yh" },
    { id: "usr-nm", name: "Nadia Mansour", initials: "NM", tone: "lavender", avatarClass: "summary-avatar--nm" }
];

let LABELS = [
    { id: "lbl-design", name: "Design", variant: "green" },
    { id: "lbl-homepage", name: "Homepage", variant: "purple" },
    { id: "lbl-client-review", name: "Client Review", variant: "peach" },
    { id: "lbl-qa", name: "QA", variant: "green" }
];

const DEFAULT_FORM_STATE = {
    title: "Finalize homepage design",
    projectId: "proj-restaurant",
    description: "Finalize the homepage design, including final copy, imagery, and visual polish. Ensure the primary and secondary CTAs are consistent with the project style guide, refine spacing and alignment across sections, and complete responsive QA on tablet and mobile.",
    status: "todo",
    priority: "high",
    assigneeIds: ["usr-as", "usr-mk"],
    startDate: "2026-11-12",
    dueDate: "2026-11-23",
    estimateText: "6h",
    labelIds: ["lbl-design", "lbl-homepage", "lbl-client-review"],
    checklist: [
        { id: "c1", title: "Review hero section spacing", completed: false },
        { id: "c2", title: "Finalize CTA hierarchy", completed: false },
        { id: "c3", title: "Confirm mobile section stacking", completed: false },
        { id: "c4", title: "Optimize images", completed: false },
        { id: "c5", title: "Prepare handoff", completed: false }
    ]
};

if (LIVE) {
    PROJECTS = LIVE.projects;
    MEMBERS = LIVE.members;
    LABELS = [];
    DEFAULT_FORM_STATE.title = "";
    DEFAULT_FORM_STATE.description = "";
    DEFAULT_FORM_STATE.projectId = new URLSearchParams(location.search).get("project") || PROJECTS[0]?.id || "";
    DEFAULT_FORM_STATE.assigneeIds = [];
    DEFAULT_FORM_STATE.startDate = "";
    DEFAULT_FORM_STATE.dueDate = "";
    DEFAULT_FORM_STATE.estimateText = "";
    DEFAULT_FORM_STATE.labelIds = [];
    DEFAULT_FORM_STATE.checklist = [];
    /* Labels have no backend endpoint: hide the field instead of showing demo labels. */
    document.getElementById("labels-box")?.closest(".form-field")?.setAttribute("hidden", "");
}

function loadInitialDraft() {
    try {
        const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
        if (!raw) {
            return structuredClone(DEFAULT_FORM_STATE);
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.checklist)) {
            return structuredClone(DEFAULT_FORM_STATE);
        }
        return {
            ...structuredClone(DEFAULT_FORM_STATE),
            ...parsed
        };
    } catch {
        return structuredClone(DEFAULT_FORM_STATE);
    }
}

let formState = loadInitialDraft();
let isAddingSubtask = false;
let lastCreatedTask = null;

const elements = {
    sidebar: document.getElementById("sidebar"),
    backdrop: document.getElementById("sidebar-backdrop"),
    mobileMenuBtn: document.getElementById("mobile-menu-btn"),
    wsBtn: document.getElementById("workspace-switcher-btn"),
    wsPopover: document.getElementById("workspace-popover"),
    wsName: document.getElementById("workspace-name-label"),
    wsRole: document.getElementById("workspace-role-badge"),
    banner: document.getElementById("live-banner"),
    bannerText: document.getElementById("live-banner-text"),
    bannerClose: document.getElementById("live-banner-close"),
    breadcrumbProjectLink: document.getElementById("breadcrumb-project-link"),
    bannerProjectName: document.getElementById("banner-project-name"),
    bannerProjectDesc: document.getElementById("banner-project-desc"),
    form: document.getElementById("create-task-form"),
    titleInput: document.getElementById("task-title"),
    projectSelect: document.getElementById("task-project"),
    descInput: document.getElementById("task-description"),
    descCounter: document.getElementById("description-counter"),
    statusSelect: document.getElementById("task-status"),
    prioritySelect: document.getElementById("task-priority"),
    assigneesBox: document.getElementById("assignees-box"),
    assigneesDropdown: document.getElementById("assignees-dropdown"),
    startDateInput: document.getElementById("task-start-date"),
    dueDateInput: document.getElementById("task-due-date"),
    estimateInput: document.getElementById("task-estimate"),
    labelsBox: document.getElementById("labels-box"),
    labelsDropdown: document.getElementById("labels-dropdown"),
    checklistItems: document.getElementById("checklist-items"),
    checklistAddBar: document.getElementById("checklist-add-bar"),
    addSubtaskBtn: document.getElementById("add-subtask-btn"),
    summaryProjectName: document.getElementById("summary-project-name"),
    summaryMembersCount: document.getElementById("summary-members-count"),
    summaryMembersAvatars: document.getElementById("summary-members-avatars"),
    summaryProjectDue: document.getElementById("summary-project-due"),
    summaryDueComparison: document.getElementById("summary-due-comparison"),
    summaryVisibility: document.getElementById("summary-visibility"),
    draftStatusText: document.getElementById("draft-status-text"),
    cancelBtn: document.getElementById("cancel-btn"),
    saveDraftBtn: document.getElementById("save-draft-btn"),
    modalBackdrop: document.getElementById("created-modal-backdrop"),
    modalDetails: document.getElementById("created-modal-details"),
    modalContinueBtn: document.getElementById("modal-continue-edit-btn"),
    modalCreateAnotherBtn: document.getElementById("modal-create-another-btn")
};

function showBanner(message, isError = false) {
    elements.banner.classList.toggle("tf-banner--error", isError);
    elements.bannerText.textContent = message;
    elements.banner.style.display = "flex";
}

function hideBanner() {
    elements.banner.style.display = "none";
}

function getSelectedProject() {
    return PROJECTS.find((p) => p.id === formState.projectId) || PROJECTS[0];
}

function populateProjects() {
    elements.projectSelect.innerHTML = "";
    PROJECTS.forEach((proj) => {
        const opt = document.createElement("option");
        opt.value = proj.id;
        opt.textContent = proj.name;
        opt.selected = proj.id === formState.projectId;
        elements.projectSelect.appendChild(opt);
    });
}

function renderProjectContext() {
    const proj = getSelectedProject();
    elements.breadcrumbProjectLink.textContent = proj.name;
    elements.bannerProjectName.textContent = proj.name;
    elements.bannerProjectDesc.textContent = proj.description;
    elements.summaryProjectName.textContent = proj.name;
    elements.summaryProjectDue.textContent = proj.dueDateLabel;
    elements.summaryVisibility.textContent = `This task will appear in All Tasks and the ${proj.name} Kanban board.`;

    const projMembers = MEMBERS.filter((m) => proj.memberIds.includes(m.id));
    elements.summaryMembersCount.textContent = `${projMembers.length} members`;
    elements.summaryMembersAvatars.innerHTML = "";
    projMembers.forEach((m) => {
        const av = document.createElement("span");
        av.className = `summary-avatar ${m.avatarClass}`;
        av.textContent = m.initials;
        av.title = m.name;
        elements.summaryMembersAvatars.appendChild(av);
    });

    const span = elements.summaryDueComparison.querySelector("span");
    if (formState.dueDate && proj.dueDateIso && formState.dueDate > proj.dueDateIso) {
        span.textContent = "Warning: Task due date is after project deadline.";
    } else {
        span.textContent = "This task is due before the project deadline.";
    }
}

function renderAssignees() {
    const chevron = elements.assigneesBox.querySelector(".box-chevron");
    elements.assigneesBox.innerHTML = "";

    formState.assigneeIds.forEach((id) => {
        const member = MEMBERS.find((m) => m.id === id);
        if (!member) {
            return;
        }
        const chip = document.createElement("span");
        chip.className = `tf-member-chip tf-member-chip--${member.tone}`;

        const av = document.createElement("span");
        av.className = "tf-member-chip__avatar";
        av.textContent = member.initials;

        const name = document.createElement("span");
        name.textContent = member.name;

        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "chip-remove-btn";
        rm.setAttribute("aria-label", `Remove ${member.name}`);
        rm.textContent = "×";
        rm.addEventListener("click", (e) => {
            e.stopPropagation();
            formState.assigneeIds = formState.assigneeIds.filter((mid) => mid !== id);
            renderAssignees();
            renderAssigneesDropdown();
        });

        chip.appendChild(av);
        chip.appendChild(name);
        chip.appendChild(rm);
        elements.assigneesBox.appendChild(chip);
    });

    if (chevron) {
        elements.assigneesBox.appendChild(chevron);
    }
}

function renderAssigneesDropdown() {
    const proj = getSelectedProject();
    const eligible = MEMBERS.filter((m) => proj.memberIds.includes(m.id));
    elements.assigneesDropdown.innerHTML = "";

    eligible.forEach((member) => {
        const isSelected = formState.assigneeIds.includes(member.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "picker-option";
        const left = document.createElement("span");
        left.textContent = `${member.name} (${member.initials})`;
        const right = document.createElement("span");
        right.textContent = isSelected ? "Selected" : "Add";
        btn.appendChild(left);
        btn.appendChild(right);
        btn.addEventListener("click", () => {
            if (isSelected) {
                formState.assigneeIds = formState.assigneeIds.filter((id) => id !== member.id);
            } else {
                formState.assigneeIds.push(member.id);
            }
            renderAssignees();
            renderAssigneesDropdown();
        });
        elements.assigneesDropdown.appendChild(btn);
    });
}

function renderLabels() {
    const chevron = elements.labelsBox.querySelector(".box-chevron");
    elements.labelsBox.innerHTML = "";

    formState.labelIds.forEach((id) => {
        const lbl = LABELS.find((l) => l.id === id);
        if (!lbl) {
            return;
        }
        const pill = document.createElement("span");
        pill.className = `label-pill label-pill--${lbl.variant}`;

        const txt = document.createElement("span");
        txt.textContent = lbl.name;

        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "chip-remove-btn";
        rm.setAttribute("aria-label", `Remove ${lbl.name}`);
        rm.textContent = "×";
        rm.addEventListener("click", (e) => {
            e.stopPropagation();
            formState.labelIds = formState.labelIds.filter((lid) => lid !== id);
            renderLabels();
            renderLabelsDropdown();
        });

        pill.appendChild(txt);
        pill.appendChild(rm);
        elements.labelsBox.appendChild(pill);
    });

    if (chevron) {
        elements.labelsBox.appendChild(chevron);
    }
}

function renderLabelsDropdown() {
    elements.labelsDropdown.innerHTML = "";
    LABELS.forEach((lbl) => {
        const isSelected = formState.labelIds.includes(lbl.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "picker-option";
        const left = document.createElement("span");
        left.textContent = lbl.name;
        const right = document.createElement("span");
        right.textContent = isSelected ? "Selected" : "Add";
        btn.appendChild(left);
        btn.appendChild(right);
        btn.addEventListener("click", () => {
            if (isSelected) {
                formState.labelIds = formState.labelIds.filter((id) => id !== lbl.id);
            } else {
                formState.labelIds.push(lbl.id);
            }
            renderLabels();
            renderLabelsDropdown();
        });
        elements.labelsDropdown.appendChild(btn);
    });
}

function renderChecklist() {
    elements.checklistItems.innerHTML = "";
    formState.checklist.forEach((item) => {
        const row = document.createElement("div");
        row.className = "checklist-item";

        const left = document.createElement("div");
        left.className = "checklist-item__left";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "checklist-item__checkbox";
        cb.checked = Boolean(item.completed);
        cb.setAttribute("aria-label", item.title);

        const title = document.createElement("span");
        title.className = "checklist-item__title";
        if (item.completed) {
            title.classList.add("checklist-item__title--done");
        }
        title.textContent = item.title;

        cb.addEventListener("change", (e) => {
            item.completed = e.target.checked;
            title.classList.toggle("checklist-item__title--done", item.completed);
        });

        const handle = document.createElement("span");
        handle.className = "checklist-item__handle";
        handle.textContent = "⋮⋮";
        handle.setAttribute("aria-hidden", "true");

        left.appendChild(cb);
        left.appendChild(title);
        row.appendChild(left);
        row.appendChild(handle);
        elements.checklistItems.appendChild(row);
    });
}

function syncInputsFromState() {
    elements.titleInput.value = formState.title;
    elements.projectSelect.value = formState.projectId;
    elements.descInput.value = formState.description;
    elements.descCounter.textContent = `${formState.description.length} / 1,000`;
    elements.statusSelect.value = formState.status;
    elements.prioritySelect.value = formState.priority;
    elements.startDateInput.value = formState.startDate;
    elements.dueDateInput.value = formState.dueDate;
    elements.estimateInput.value = formState.estimateText;
    renderProjectContext();
    renderAssignees();
    renderAssigneesDropdown();
    renderLabels();
    renderLabelsDropdown();
    renderChecklist();
}

function clearValidationErrors() {
    ["title", "projectId", "description", "dueDate"].forEach((key) => {
        const errEl = document.getElementById(`error-${key}`);
        if (errEl) {
            errEl.textContent = "";
            errEl.style.display = "none";
        }
    });
    [elements.titleInput, elements.projectSelect, elements.descInput, elements.dueDateInput].forEach((ctrl) => {
        ctrl.removeAttribute("aria-invalid");
        ctrl.removeAttribute("aria-describedby");
    });
}

function validateForm() {
    clearValidationErrors();
    const errors = {};

    const cleanTitle = String(formState.title || "").trim();
    if (!cleanTitle) {
        errors.title = "Task title is required.";
    } else if (cleanTitle.length < 3) {
        errors.title = "Task title must be at least 3 characters.";
    }

    if (!formState.projectId) {
        errors.projectId = "Please select a project.";
    }

    if (String(formState.description || "").length > 1000) {
        errors.description = "Description cannot exceed 1,000 characters.";
    }

    if (formState.startDate && formState.dueDate && formState.dueDate < formState.startDate) {
        errors.dueDate = "Due date cannot be earlier than the start date.";
    }

    const orderedFields = [
        { key: "title", el: elements.titleInput },
        { key: "projectId", el: elements.projectSelect },
        { key: "description", el: elements.descInput },
        { key: "dueDate", el: elements.dueDateInput }
    ];

    let firstInvalidEl = null;
    orderedFields.forEach(({ key, el }) => {
        if (errors[key]) {
            const errEl = document.getElementById(`error-${key}`);
            if (errEl) {
                errEl.textContent = errors[key];
                errEl.style.display = "block";
            }
            el.setAttribute("aria-invalid", "true");
            el.setAttribute("aria-describedby", `error-${key}`);
            if (!firstInvalidEl) {
                firstInvalidEl = el;
            }
        }
    });

    if (firstInvalidEl) {
        firstInvalidEl.focus();
        return false;
    }
    return true;
}

function saveDraftToLocal() {
    try {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(formState));
        elements.draftStatusText.textContent = "Draft saved just now";
        showBanner(LIVE ? "Draft saved in this browser. It is not sent to the server until you create the task." : "Local demo draft saved to browser storage.", false);
    } catch {
        elements.draftStatusText.textContent = "Draft saved in memory";
        showBanner("Saved draft in current session memory.", false);
    }
}

function persistCreatedTask(task) {
    if (LIVE) {
        return;
    }
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        const list = raw ? JSON.parse(raw) : [];
        const next = Array.isArray(list) ? [task, ...list] : [task];
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
        // Ignore storage write failure in restricted contexts
    }
}

function openCreatedModal(task) {
    const proj = PROJECTS.find((p) => p.id === task.projectId) || PROJECTS[0];
    const assigneeNames = task.assigneeIds
        .map((id) => MEMBERS.find((m) => m.id === id)?.name)
        .filter(Boolean)
        .join(", ") || "Unassigned";

    elements.modalDetails.innerHTML = "";
    const rows = [
        ["Task ID", task.id],
        ["Title", task.title],
        ["Project", proj.name],
        ["Status / Priority", `${task.status} / ${task.priority}`],
        ["Assignees", assigneeNames],
        ["Due Date", task.dueDate || "Not set"],
        ["Checklist Items", `${task.checklist.length} items`]
    ];

    rows.forEach(([label, val]) => {
        const row = document.createElement("div");
        row.className = "tf-modal__summary-row";
        const k = document.createElement("strong");
        k.textContent = label;
        const v = document.createElement("span");
        v.textContent = val;
        row.appendChild(k);
        row.appendChild(v);
        elements.modalDetails.appendChild(row);
    });

    elements.modalBackdrop.classList.add("tf-modal-backdrop--open");
    elements.modalContinueBtn.focus();
}

function closeCreatedModal() {
    elements.modalBackdrop.classList.remove("tf-modal-backdrop--open");
}

// Event Listeners
elements.mobileMenuBtn?.addEventListener("click", () => {
    elements.sidebar.classList.toggle("app-sidebar--open");
    elements.backdrop.classList.toggle("sidebar-backdrop--open");
});

elements.backdrop?.addEventListener("click", () => {
    elements.sidebar?.classList.remove("app-sidebar--open");
    elements.backdrop?.classList.remove("sidebar-backdrop--open");
});

elements.wsBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = elements.wsPopover.style.display === "block";
    elements.wsPopover.style.display = isOpen ? "none" : "block";
    elements.wsBtn.setAttribute("aria-expanded", String(!isOpen));
});

elements.wsPopover?.querySelectorAll("[data-ws-name]").forEach((btn) => {
    btn.addEventListener("click", () => {
        elements.wsName.textContent = btn.getAttribute("data-ws-name");
        elements.wsRole.textContent = btn.getAttribute("data-ws-role");
        elements.wsPopover.style.display = "none";
        elements.wsBtn.setAttribute("aria-expanded", "false");
        showBanner(`Switched demo workspace to "${elements.wsName.textContent}".`, false);
    });
});

document.addEventListener("click", (e) => {
    if (elements.wsPopover && !elements.wsPopover.contains(e.target) && !elements.wsBtn?.contains(e.target)) {
        elements.wsPopover.style.display = "none";
        elements.wsBtn.setAttribute("aria-expanded", "false");
    }
    if (!elements.assigneesBox.contains(e.target) && !elements.assigneesDropdown.contains(e.target)) {
        elements.assigneesDropdown.style.display = "none";
    }
    if (!elements.labelsBox.contains(e.target) && !elements.labelsDropdown.contains(e.target)) {
        elements.labelsDropdown.style.display = "none";
    }
});

document.querySelectorAll("[data-nav-demo]").forEach((el) => {
    el.addEventListener("click", (e) => {
        e.preventDefault();
        const target = el.getAttribute("data-nav-demo");
        showBanner(`Demo route preview: "${target}" is part of the full TaskFlow suite; staying on Create Task (04/13).`, false);
    });
});

elements.bannerClose.addEventListener("click", hideBanner);

elements.titleInput.addEventListener("input", (e) => {
    formState.title = e.target.value;
});

elements.projectSelect.addEventListener("change", (e) => {
    formState.projectId = e.target.value;
    const proj = getSelectedProject();
    formState.assigneeIds = formState.assigneeIds.filter((id) => proj.memberIds.includes(id));
    renderProjectContext();
    renderAssignees();
    renderAssigneesDropdown();
});

elements.descInput.addEventListener("input", (e) => {
    formState.description = e.target.value;
    elements.descCounter.textContent = `${formState.description.length} / 1,000`;
});

elements.statusSelect.addEventListener("change", (e) => {
    formState.status = e.target.value;
});

elements.prioritySelect.addEventListener("change", (e) => {
    formState.priority = e.target.value;
});

elements.assigneesBox.addEventListener("click", () => {
    const open = elements.assigneesDropdown.style.display === "block";
    elements.assigneesDropdown.style.display = open ? "none" : "block";
    elements.labelsDropdown.style.display = "none";
});

elements.labelsBox.addEventListener("click", () => {
    const open = elements.labelsDropdown.style.display === "block";
    elements.labelsDropdown.style.display = open ? "none" : "block";
    elements.assigneesDropdown.style.display = "none";
});

elements.startDateInput.addEventListener("change", (e) => {
    formState.startDate = e.target.value;
});

elements.dueDateInput.addEventListener("change", (e) => {
    formState.dueDate = e.target.value;
    renderProjectContext();
});

elements.estimateInput.addEventListener("input", (e) => {
    formState.estimateText = e.target.value;
});

elements.addSubtaskBtn.addEventListener("click", () => {
    if (isAddingSubtask) {
        return;
    }
    isAddingSubtask = true;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "checklist-add-input";
    input.placeholder = "Enter subtask title and press Enter...";
    input.setAttribute("aria-label", "New subtask title");

    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            const clean = input.value.trim();
            if (clean) {
                formState.checklist.push({
                    id: `chk-${Date.now().toString(36)}`,
                    title: clean,
                    completed: false
                });
                renderChecklist();
            }
            isAddingSubtask = false;
            input.remove();
            elements.addSubtaskBtn.style.display = "inline-flex";
        } else if (e.key === "Escape") {
            isAddingSubtask = false;
            input.remove();
            elements.addSubtaskBtn.style.display = "inline-flex";
        }
    });

    elements.addSubtaskBtn.style.display = "none";
    elements.checklistAddBar.appendChild(input);
    input.focus();
});

elements.saveDraftBtn.addEventListener("click", saveDraftToLocal);

elements.cancelBtn.addEventListener("click", () => {
    formState = structuredClone(DEFAULT_FORM_STATE);
    try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
        // Ignore storage failure
    }
    clearValidationErrors();
    syncInputsFromState();
    elements.draftStatusText.textContent = "Changes discarded (demo)";
    showBanner("Cancelled without creating a task; default demo values restored.", false);
});

let submitting = false;

elements.form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (submitting) {
        return;
    }
    if (!validateForm()) {
        showBanner("Please fix the highlighted validation errors before creating the task.", true);
        return;
    }

    if (LIVE) {
        submitting = true;
        try {
            const saved = await liveApi.createLiveTask({ ...formState, title: formState.title.trim() });
            lastCreatedTask = {
                ...structuredClone(formState),
                id: saved.id,
                title: saved.title,
                status: saved.status,
                priority: saved.priority,
                createdAt: saved.createdAt
            };
            try {
                window.localStorage.removeItem(DRAFT_STORAGE_KEY);
            } catch {
                // Ignore storage failure
            }
            showBanner(`Task "${saved.title}" created.`, false);
            openCreatedModal(lastCreatedTask);
        } catch (error) {
            showBanner(error?.message || "Could not create the task.", true);
        } finally {
            submitting = false;
        }
        return;
    }

    const created = {
        id: `tsk-${Date.now().toString(36).slice(-6)}`,
        ...structuredClone(formState),
        title: formState.title.trim(),
        createdAt: new Date().toISOString()
    };

    lastCreatedTask = created;
    persistCreatedTask(created);
    showBanner(`Local demo task "${created.title}" (${created.id}) created.`, false);
    openCreatedModal(created);
});

elements.modalContinueBtn.addEventListener("click", () => {
    closeCreatedModal();
    elements.titleInput.focus();
});

elements.modalCreateAnotherBtn.addEventListener("click", () => {
    closeCreatedModal();
    formState = {
        ...structuredClone(DEFAULT_FORM_STATE),
        title: "",
        description: "",
        checklist: []
    };
    clearValidationErrors();
    syncInputsFromState();
    elements.titleInput.focus();
    showBanner("Ready to create another local demo task.", false);
});

populateProjects();
syncInputsFromState();
