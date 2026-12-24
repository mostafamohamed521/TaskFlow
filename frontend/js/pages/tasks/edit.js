/**
 * TaskFlow — page script (05-edit-task).
 */

/* ==========================================================================
   5. STORE, VALIDATION & PAGE LOGIC (Vanilla ES6 Module)
   ========================================================================== */
import { isApiMode } from "../../api/client.js";

/* API mode: the task, its checklist and its history come from the backend (services/api/tasks-edit-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/tasks-edit-live.js") : null;
const LIVE = liveApi ? ((await liveApi.loadEditState().catch((error) => ({ error }))) ?? { error: null }) : null;

if (LIVE && !LIVE.tasksById) {
    const box = document.createElement("div");

    box.setAttribute("role", "alert");
    box.style.cssText = "margin:24px;padding:16px 20px;border:1px solid #e5d5d5;border-radius:12px;background:#fff7f7;color:#7a2e2e";
    box.textContent = LIVE.error?.message || "No task selected. Open a task from All Tasks or My Tasks.";
    (document.querySelector("main") || document.body).replaceChildren(box);
    throw new Error("edit: nothing to show");
}

const STORAGE_KEY = "taskflow_demo_store_v1";
const SCHEMA_VERSION = 1;

const INITIAL_SEED = {
    schemaVersion: SCHEMA_VERSION,
    currentUser: {
        id: "usr-alaa",
        name: "Alaa Salem",
        initials: "AS",
        role: "Editor"
    },
    workspaces: [
        { id: "ws-creative", name: "My Creative Studio", badge: "Freelancer" },
        { id: "ws-product", name: "TaskFlow Product Hub", badge: "Team" }
    ],
    activeWorkspaceId: "ws-creative",
    projects: [
        { id: "prj-restaurant", name: "Restaurant Website" },
        { id: "prj-mobile-app", name: "Mobile Ordering App" }
    ],
    members: {
        "usr-alaa": { id: "usr-alaa", name: "Alaa Salem", initials: "AS", tone: "sage" },
        "usr-maya": { id: "usr-maya", name: "Maya Khan", initials: "MK", tone: "peach" },
        "usr-ahmed": { id: "usr-ahmed", name: "Ahmed Hassan", initials: "AH", tone: "slate" }
    },
    tasksById: {
        "TASK-128": {
            id: "TASK-128",
            projectId: "prj-restaurant",
            title: "Finalize homepage design",
            description:
                "Complete the homepage design for the restaurant website, including the hero section, key highlights (menu, location, reservations), and a clear call-to-action. Ensure the design matches the approved brand style and is ready for client review.",
            status: "In Review",
            columnId: "col-review",
            priority: "High",
            assigneeIds: ["usr-alaa", "usr-maya"],
            startDate: "2026-11-08",
            dueDate: "2026-11-23",
            labels: ["Design", "Homepage", "Client Review"],
            estimatedMinutes: 360,
            checklist: [
                { id: "chk-1", text: "Design hero section with headline and CTA", completed: true },
                { id: "chk-2", text: "Add key sections (menu, location, reservations)", completed: true },
                { id: "chk-3", text: "Apply brand colors and typography", completed: true },
                { id: "chk-4", text: "Prepare responsive layouts (tablet & mobile)", completed: false },
                { id: "chk-5", text: "Send design for client review", completed: false }
            ],
            createdAt: "2026-11-01T09:00:00Z",
            updatedAt: "2026-11-16T10:24:00Z",
            isArchived: false,
            archivedAt: null
        }
    },
    activityByTaskId: {
        "TASK-128": [
            {
                id: "act-1",
                title: "Status changed to In Review",
                actor: "Alaa Salem",
                timestampLabel: "Nov 16, 2026 at 10:24 AM"
            },
            {
                id: "act-2",
                title: "Checklist updated (1 item completed)",
                actor: "Maya Khan",
                timestampLabel: "Nov 15, 2026 at 4:18 PM"
            },
            {
                id: "act-3",
                title: "Task details updated (description)",
                actor: "Alaa Salem",
                timestampLabel: "Nov 14, 2026 at 11:02 AM"
            }
        ]
    }
};

function cloneData(value) {
    return JSON.parse(JSON.stringify(value));
}

function loadStore() {
    if (LIVE) {
        return LIVE;
    }
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            const fresh = cloneData(INITIAL_SEED);
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
            return fresh;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !parsed.tasksById) {
            const reset = cloneData(INITIAL_SEED);
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reset));
            return reset;
        }
        return parsed;
    } catch (_err) {
        return cloneData(INITIAL_SEED);
    }
}

let state = loadStore();

function persistStore() {
    if (LIVE) {
        return;
    }
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_err) {
        // Ignore local storage errors in restricted demo contexts
    }
}

function isValidIsoDate(dateString) {
    if (!dateString || typeof dateString !== "string") return false;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString.trim());
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

function validateTaskDraft(draft) {
    const errors = {};
    const title = String(draft.title || "").trim();
    if (!title) {
        errors.title = "Task title is required.";
    } else if (title.length < 3) {
        errors.title = "Task title must be at least 3 characters.";
    }
    if (!Array.isArray(draft.assigneeIds) || draft.assigneeIds.length === 0) {
        errors.assigneeIds = "At least one assignee is required.";
    }
    if (draft.startDate && !isValidIsoDate(draft.startDate)) {
        errors.startDate = "Invalid start date.";
    }
    if (!draft.dueDate || !isValidIsoDate(draft.dueDate)) {
        errors.dueDate = "Due date is required.";
    } else if (draft.startDate && isValidIsoDate(draft.startDate) && draft.dueDate < draft.startDate) {
        errors.dueDate = "Due date cannot be earlier than start date.";
    }
    if (!Number.isFinite(Number(draft.estimatedMinutes)) || Number(draft.estimatedMinutes) < 0) {
        errors.estimatedMinutes = "Estimated effort must be 0 or more.";
    }
    return { isValid: Object.keys(errors).length === 0, errors };
}

const root = document.querySelector("[data-task-root]");
const form = document.querySelector("[data-task-form]");
const sidebar = document.querySelector("[data-sidebar]");
const backdrop = document.querySelector("[data-mobile-backdrop]");
const mobileMenuBtn = document.querySelector("[data-mobile-menu-btn]");
const workspaceTrigger = document.querySelector("[data-workspace-trigger]");
const workspaceMenu = document.querySelector("[data-workspace-menu]");
const confirmDialog = document.querySelector("[data-confirm-dialog]");
const toastEl = document.querySelector("[data-toast]");

let initialTaskSnapshot = null;
let draftTask = null;
let pendingDialogAction = null;
let toastTimer = null;

function showToast(message, isError = false) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.toggle("tf-toast--error", isError);
    toastEl.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
        toastEl.hidden = true;
    }, 3200);
}

function formatShortDate(isoDate) {
    if (!isoDate) return "—";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    return dt.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC"
    });
}

function formatEstimateHours(minutes) {
    const mins = Number(minutes) || 0;
    if (mins === 0) return "0h";
    if (mins % 60 === 0) return `${mins / 60}h`;
    return `${(mins / 60).toFixed(1)}h`;
}

function hasUnsavedChanges() {
    if (!initialTaskSnapshot || !draftTask) return false;
    const keys = [
        "title",
        "description",
        "projectId",
        "status",
        "priority",
        "assigneeIds",
        "startDate",
        "dueDate",
        "labels",
        "estimatedMinutes",
        "checklist"
    ];
    return keys.some((k) => JSON.stringify(initialTaskSnapshot[k]) !== JSON.stringify(draftTask[k]));
}

function clearValidationErrors() {
    form?.querySelectorAll("[data-error-for]").forEach((el) => {
        el.textContent = "";
        el.hidden = true;
    });
    form?.querySelectorAll("[aria-invalid='true']").forEach((el) => {
        el.removeAttribute("aria-invalid");
    });
}

function renderValidationErrors(errors) {
    clearValidationErrors();
    let firstInvalid = null;
    Object.entries(errors).forEach(([field, msg]) => {
        const errEl = form.querySelector(`[data-error-for="${field}"]`);
        if (errEl) {
            errEl.textContent = msg;
            errEl.hidden = false;
        }
        const inputEl = form.querySelector(`[name="${field}"]`) ||
            (field === "assigneeIds" ? form.querySelector("[data-add-assignee-select]") : null);
        if (inputEl) {
            inputEl.setAttribute("aria-invalid", "true");
            if (!firstInvalid) firstInvalid = inputEl;
        }
    });
    if (firstInvalid && typeof firstInvalid.focus === "function") firstInvalid.focus();
}

function getLabelChipModifier(labelName) {
    const low = labelName.toLowerCase();
    if (low === "design") return "design";
    if (low === "homepage") return "homepage";
    if (low.includes("client")) return "client";
    return "default";
}

function renderWorkspaceSwitcher() {
    if (!workspaceMenu) return;
    const activeWs = state.workspaces.find((w) => w.id === state.activeWorkspaceId) || state.workspaces[0];
    const nameEl = document.querySelector("[data-workspace-name]");
    const badgeEl = document.querySelector("[data-workspace-badge]");
    if (nameEl && activeWs) nameEl.textContent = activeWs.name;
    if (badgeEl && activeWs) badgeEl.textContent = activeWs.badge;

    workspaceMenu.textContent = "";
    state.workspaces.forEach((ws) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tf-workspace-menu__option";
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-checked", String(ws.id === state.activeWorkspaceId));
        btn.textContent = `${ws.name} (${ws.badge})`;
        btn.addEventListener("click", () => {
            if (LIVE) {
                workspaceMenu.hidden = true;
                return;
            }
            state.activeWorkspaceId = ws.id;
            persistStore();
            renderWorkspaceSwitcher();
            workspaceMenu.hidden = true;
            workspaceTrigger.setAttribute("aria-expanded", "false");
            showToast(`Switched workspace to ${ws.name} (demo/local)`);
        });
        workspaceMenu.appendChild(btn);
    });
}

function renderFormFields() {
    if (!draftTask) return;

    const project = state.projects.find((p) => p.id === draftTask.projectId) || state.projects[0];
    document.querySelectorAll("[data-breadcrumb-project]").forEach((el) => {
        if (project) el.textContent = project.name;
    });
    document.querySelectorAll("[data-breadcrumb-task-id]").forEach((el) => {
        el.textContent = draftTask.key ?? draftTask.id;
    });

    const headerId = document.querySelector("[data-header-task-id]");
    const headerTitle = document.querySelector("[data-header-task-title]");
    if (headerId) headerId.textContent = draftTask.key ?? draftTask.id;
    if (headerTitle) headerTitle.textContent = draftTask.title || "Untitled task";

    const titleInput = form.querySelector("[data-field='title']");
    const descInput = form.querySelector("[data-field='description']");
    const projectSelect = form.querySelector("[data-field='projectId']");
    const statusSelect = form.querySelector("[data-field='status']");
    const prioritySelect = form.querySelector("[data-field='priority']");
    const startInput = form.querySelector("[data-field='startDate']");
    const dueInput = form.querySelector("[data-field='dueDate']");
    const estInput = form.querySelector("[data-field='estimatedMinutes']");

    if (titleInput && document.activeElement !== titleInput) titleInput.value = draftTask.title;
    if (descInput && document.activeElement !== descInput) descInput.value = draftTask.description;
    if (projectSelect) projectSelect.value = draftTask.projectId;
    if (statusSelect) statusSelect.value = draftTask.status;
    if (prioritySelect) prioritySelect.value = draftTask.priority;
    if (startInput) startInput.value = draftTask.startDate || "";
    if (dueInput) dueInput.value = draftTask.dueDate || "";
    if (estInput && document.activeElement !== estInput) estInput.value = String(draftTask.estimatedMinutes ?? 0);

    const assigneesList = form.querySelector("[data-assignees-list]");
    const addAssigneeSelect = form.querySelector("[data-add-assignee-select]");
    if (assigneesList) {
        assigneesList.textContent = "";
        const showRemove = hasUnsavedChanges() || draftTask.assigneeIds.length > 2;
        draftTask.assigneeIds.forEach((memberId) => {
            const member = state.members[memberId];
            if (!member) return;
            const chip = document.createElement("span");
            chip.className = "tf-assignee-chip";

            const av = document.createElement("span");
            av.className = `tf-member-chip-avatar tf-member-chip-avatar--${member.tone || "sage"}`;
            av.textContent = member.initials;

            const nameSpan = document.createElement("span");
            nameSpan.textContent = member.name;

            chip.appendChild(av);
            chip.appendChild(nameSpan);

            if (showRemove) {
                const rem = document.createElement("button");
                rem.type = "button";
                rem.className = "tf-assignee-chip__remove";
                rem.setAttribute("aria-label", `Remove ${member.name}`);
                rem.textContent = "\u00d7";
                rem.addEventListener("click", () => {
                    draftTask.assigneeIds = draftTask.assigneeIds.filter((id) => id !== member.id);
                    renderFormFields();
                    renderDirtyState();
                });
                chip.appendChild(rem);
            }
            assigneesList.appendChild(chip);
        });
    }

    if (addAssigneeSelect) {
        addAssigneeSelect.textContent = "";
        const opt0 = document.createElement("option");
        opt0.value = "";
        opt0.textContent = "+ Add";
        addAssigneeSelect.appendChild(opt0);

        Object.values(state.members).forEach((member) => {
            if (!draftTask.assigneeIds.includes(member.id)) {
                const opt = document.createElement("option");
                opt.value = member.id;
                opt.textContent = member.name;
                addAssigneeSelect.appendChild(opt);
            }
        });
    }

    const labelsList = form.querySelector("[data-labels-list]");
    if (labelsList) {
        labelsList.textContent = "";
        draftTask.labels.forEach((lbl) => {
            const chip = document.createElement("span");
            chip.className = `tf-tag-chip tf-tag-chip--${getLabelChipModifier(lbl)}`;

            const span = document.createElement("span");
            span.textContent = lbl;

            const rem = document.createElement("button");
            rem.type = "button";
            rem.className = "tf-tag-chip__remove";
            rem.setAttribute("aria-label", `Remove label ${lbl}`);
            rem.textContent = "\u00d7";
            rem.addEventListener("click", () => {
                draftTask.labels = draftTask.labels.filter((item) => item !== lbl);
                renderFormFields();
                renderDirtyState();
            });

            chip.appendChild(span);
            chip.appendChild(rem);
            labelsList.appendChild(chip);
        });
    }

    renderChecklist();
    renderSummarySidebar();
}

function renderChecklist() {
    const listEl = form.querySelector("[data-checklist-list]");
    const countEl = form.querySelector("[data-checklist-count]");
    const progressEl = form.querySelector("[data-checklist-progress]");
    if (!listEl || !draftTask) return;

    const items = draftTask.checklist || [];
    const doneCount = items.filter((i) => i.completed).length;
    const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

    if (countEl) countEl.textContent = `${doneCount}/${items.length} complete`;
    if (progressEl) progressEl.style.width = `${pct}%`;

    listEl.textContent = "";
    items.forEach((item, index) => {
        const row = document.createElement("div");
        row.className = "tf-checklist-item";

        const left = document.createElement("div");
        left.className = "tf-checklist-item__left";

        const handle = document.createElement("button");
        handle.type = "button";
        handle.className = "tf-drag-handle";
        handle.setAttribute("aria-label", `Move ${item.text} up`);
        handle.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="3.5" r="1.2"/><circle cx="11" cy="3.5" r="1.2"/><circle cx="5" cy="8" r="1.2"/><circle cx="11" cy="8" r="1.2"/><circle cx="5" cy="12.5" r="1.2"/><circle cx="11" cy="12.5" r="1.2"/></svg>`;
        handle.addEventListener("click", () => {
            if (index === 0) return;
            const copy = [...draftTask.checklist];
            const [moved] = copy.splice(index, 1);
            copy.splice(index - 1, 0, moved);
            draftTask.checklist = copy;
            renderChecklist();
            renderDirtyState();
        });

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "tf-checkbox";
        cb.id = `chk-${item.id}`;
        cb.setAttribute("aria-label", item.title || "Checklist item");
        cb.checked = Boolean(item.completed);
        cb.addEventListener("change", () => {
            item.completed = cb.checked;
            renderChecklist();
            renderDirtyState();
        });

        const lbl = document.createElement("label");
        lbl.htmlFor = `chk-${item.id}`;
        lbl.className = `tf-checklist-item__label ${item.completed ? "tf-checklist-item__label--done" : ""}`;
        lbl.textContent = item.text;

        left.appendChild(handle);
        left.appendChild(cb);
        left.appendChild(lbl);

        const moreBtn = document.createElement("button");
        moreBtn.type = "button";
        moreBtn.className = "tf-checklist-item__more";
        moreBtn.setAttribute("aria-label", `Remove ${item.text}`);
        moreBtn.textContent = "\u2022\u2022\u2022";
        moreBtn.addEventListener("click", () => {
            draftTask.checklist = draftTask.checklist.filter((c) => c.id !== item.id);
            renderChecklist();
            renderDirtyState();
        });

        row.appendChild(left);
        row.appendChild(moreBtn);
        listEl.appendChild(row);
    });
}

function renderSummarySidebar() {
    const box = document.querySelector("[data-task-summary]");
    if (!box || !draftTask) return;
    const project = state.projects.find((p) => p.id === draftTask.projectId);
    box.textContent = "";

    const rows = [
        {
            key: "Task ID",
            icon: `<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h5"/>`,
            fill: (dd) => { dd.textContent = draftTask.key ?? draftTask.id; }
        },
        {
            key: "Project",
            icon: `<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>`,
            fill: (dd) => {
                const a = document.createElement("a");
                a.href = "#project";
                a.className = "tf-summary-link";
                a.textContent = project ? project.name : "Restaurant Website";
                a.addEventListener("click", (e) => {
                    e.preventDefault();
                    showToast(`Opened ${a.textContent} (demo/local)`);
                });
                dd.appendChild(a);
            }
        },
        {
            key: "Current Status",
            icon: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`,
            fill: (dd) => {
                const b = document.createElement("span");
                b.className = "tf-badge tf-badge--status-review";
                b.textContent = draftTask.status;
                dd.appendChild(b);
            }
        },
        {
            key: "Priority",
            icon: `<path d="M5 4v16M5 5h11l-2 4 2 4H5"/>`,
            fill: (dd) => {
                const b = document.createElement("span");
                const p = String(draftTask.priority).toLowerCase();
                b.className = `tf-badge tf-badge--priority-${p === "high" ? "high" : p === "medium" ? "medium" : "low"}`;
                b.textContent = draftTask.priority;
                dd.appendChild(b);
            }
        },
        {
            key: "Assignees",
            icon: `<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>`,
            fill: (dd) => {
                draftTask.assigneeIds.forEach((id) => {
                    const m = state.members[id];
                    if (!m) return;
                    const av = document.createElement("span");
                    av.className = `tf-member-chip-avatar tf-member-chip-avatar--${m.tone || "sage"}`;
                    av.title = m.name;
                    av.textContent = m.initials;
                    dd.appendChild(av);
                });
            }
        },
        {
            key: "Start Date",
            icon: `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>`,
            fill: (dd) => { dd.textContent = formatShortDate(draftTask.startDate); }
        },
        {
            key: "Due Date",
            icon: `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>`,
            fill: (dd) => { dd.textContent = formatShortDate(draftTask.dueDate); }
        },
        {
            key: "Estimated Effort",
            icon: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`,
            fill: (dd) => { dd.textContent = formatEstimateHours(draftTask.estimatedMinutes); }
        },
        {
            key: "Labels",
            icon: `<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.2" fill="currentColor"/>`,
            fill: (dd) => {
                draftTask.labels.forEach((lbl) => {
                    const chip = document.createElement("span");
                    chip.className = `tf-tag-chip tf-tag-chip--${getLabelChipModifier(lbl)}`;
                    chip.textContent = lbl;
                    dd.appendChild(chip);
                });
            }
        }
    ];

    rows.forEach((r) => {
        const row = document.createElement("div");
        row.className = "tf-summary-row";

        const dt = document.createElement("dt");
        dt.className = "tf-summary-row__key";
        dt.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${r.icon}</svg>`;
        const span = document.createElement("span");
        span.textContent = r.key;
        dt.appendChild(span);

        const dd = document.createElement("dd");
        dd.className = "tf-summary-row__val";
        r.fill(dd);

        row.appendChild(dt);
        row.appendChild(dd);
        box.appendChild(row);
    });
}

function renderRecentActivity() {
    const list = document.querySelector("[data-recent-activity]");
    if (!list) return;
    list.textContent = "";
    const items = (state.activityByTaskId[draftTask.id] || []).slice(0, 3);
    items.forEach((act) => {
        const item = document.createElement("div");
        item.className = "tf-activity-item";

        const dot = document.createElement("span");
        dot.className = "tf-activity-item__dot";
        dot.setAttribute("aria-hidden", "true");

        const body = document.createElement("div");
        body.className = "tf-activity-item__body";

        const title = document.createElement("span");
        title.className = "tf-activity-item__title";
        title.textContent = act.title;

        const meta = document.createElement("span");
        meta.className = "tf-activity-item__meta";
        meta.textContent = `by ${act.actor} \u2022 ${act.timestampLabel}`;

        body.appendChild(title);
        body.appendChild(meta);
        item.appendChild(dot);
        item.appendChild(body);
        list.appendChild(item);
    });
}

function renderDirtyState() {
    const dirty = hasUnsavedChanges();
    const badge = document.querySelector("[data-dirty-badge]");
    const badgeText = document.querySelector("[data-dirty-badge-text]");
    const footerStatus = document.querySelector("[data-footer-status]");
    const archiveLabel = document.querySelector("[data-archive-label]");

    if (badge) badge.classList.toggle("tf-dirty-pill--clean", !dirty);
    if (badgeText) badgeText.textContent = dirty ? "Unsaved changes" : "All changes saved";

    if (footerStatus) {
        footerStatus.textContent = "";
        const dot = document.createElement("span");
        dot.className = "tf-dirty-pill__dot";
        dot.setAttribute("aria-hidden", "true");

        const strong = document.createElement("strong");
        const span = document.createElement("span");
        if (dirty) {
            strong.textContent = "Unsaved changes";
            span.textContent = "You have unsaved changes to this task.";
        } else {
            strong.textContent = "Saved";
            span.textContent = "All changes stored in local demo state.";
        }
        footerStatus.appendChild(dot);
        footerStatus.appendChild(strong);
        footerStatus.appendChild(span);
    }

    if (archiveLabel && draftTask) {
        archiveLabel.textContent = draftTask.isArchived ? "Restore Task" : "Archive Task";
    }
}

function openConfirmDialog(title, desc, onConfirm) {
    if (!confirmDialog || typeof confirmDialog.showModal !== "function") {
        onConfirm();
        return;
    }
    confirmDialog.querySelector("[data-dialog-title]").textContent = title;
    confirmDialog.querySelector("[data-dialog-desc]").textContent = desc;
    pendingDialogAction = onConfirm;
    confirmDialog.showModal();
}

function bindEvents() {
    mobileMenuBtn?.addEventListener("click", () => {
        const open = !sidebar.classList.contains("is-open");
        sidebar.classList.toggle("is-open", open);
        backdrop.classList.toggle("is-open", open);
        mobileMenuBtn.setAttribute("aria-expanded", String(open));
    });

    backdrop?.addEventListener("click", () => {
        sidebar.classList.remove("is-open");
        backdrop.classList.remove("is-open");
        mobileMenuBtn.setAttribute("aria-expanded", "false");
    });

    workspaceTrigger?.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = workspaceMenu.hidden;
        workspaceMenu.hidden = !open;
        workspaceTrigger.setAttribute("aria-expanded", String(open));
    });

    document.addEventListener("click", () => {
        if (workspaceMenu) workspaceMenu.hidden = true;
        workspaceTrigger?.setAttribute("aria-expanded", "false");
    });

    form?.addEventListener("input", (e) => {
        const field = e.target.getAttribute("data-field");
        if (!field || !draftTask) return;
        draftTask[field] = field === "estimatedMinutes" ? Number(e.target.value) : e.target.value;
        if (field === "title") {
            const ht = document.querySelector("[data-header-task-title]");
            if (ht) ht.textContent = e.target.value.trim() || "Untitled task";
        }
        clearValidationErrors();
        renderSummarySidebar();
        renderDirtyState();
    });

    form?.addEventListener("change", (e) => {
        const field = e.target.getAttribute("data-field");
        if (!field || !draftTask) return;
        draftTask[field] = field === "estimatedMinutes" ? Number(e.target.value) : e.target.value;
        renderFormFields();
        renderDirtyState();
    });

    const addAssigneeSel = form?.querySelector("[data-add-assignee-select]");
    addAssigneeSel?.addEventListener("change", () => {
        if (addAssigneeSel.value && !draftTask.assigneeIds.includes(addAssigneeSel.value)) {
            draftTask.assigneeIds.push(addAssigneeSel.value);
            renderFormFields();
            renderDirtyState();
        }
        addAssigneeSel.value = "";
    });

    const addLabelSel = form?.querySelector("[data-add-label-select]");
    addLabelSel?.addEventListener("change", () => {
        if (addLabelSel.value && !draftTask.labels.includes(addLabelSel.value)) {
            draftTask.labels.push(addLabelSel.value);
            renderFormFields();
            renderDirtyState();
        }
        addLabelSel.value = "";
    });

    form?.querySelectorAll("[data-format]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const ta = form.querySelector("[data-field='description']");
            if (!ta) return;
            ta.value = `${ta.value} [${btn.getAttribute("data-format")}]`;
            draftTask.description = ta.value;
            renderDirtyState();
        });
    });

    const toggleChkBtn = form?.querySelector("[data-toggle-add-checklist]");
    const chkBox = form?.querySelector("[data-checklist-add-box]");
    const chkInput = form?.querySelector("[data-new-checklist-input]");
    const chkConfirm = form?.querySelector("[data-confirm-add-checklist]");

    toggleChkBtn?.addEventListener("click", () => {
        if (!chkBox) return;
        chkBox.hidden = !chkBox.hidden;
        if (!chkBox.hidden) chkInput?.focus();
    });

    const pushChecklistItem = () => {
        const val = String(chkInput?.value || "").trim();
        if (!val) return;
        draftTask.checklist.push({ id: `chk-${Date.now()}`, text: val, completed: false });
        chkInput.value = "";
        chkBox.hidden = true;
        renderChecklist();
        renderDirtyState();
    };

    chkConfirm?.addEventListener("click", pushChecklistItem);
    chkInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            pushChecklistItem();
        }
    });

    document.querySelector("[data-cancel-btn]")?.addEventListener("click", () => {
        const revert = () => {
            draftTask = cloneData(initialTaskSnapshot);
            clearValidationErrors();
            renderFormFields();
            renderDirtyState();
            showToast("Reverted unsaved changes.");
        };
        if (hasUnsavedChanges()) {
            openConfirmDialog("Discard unsaved changes?", "Restore the last saved task values?", revert);
        } else {
            revert();
        }
    });

    document.querySelector("[data-save-btn]")?.addEventListener("click", () => {
        const res = validateTaskDraft(draftTask);
        if (!res.isValid) {
            renderValidationErrors(res.errors);
            showToast("Please fix validation errors before saving.", true);
            return;
        }

        if (LIVE) {
            const saveBtn = form.querySelector("[type='submit']");
            if (saveBtn) saveBtn.disabled = true;
            liveApi.saveTask(draftTask, initialTaskSnapshot).then((fresh) => {
                state.tasksById[fresh.task.id] = fresh.task;
                state.activityByTaskId[fresh.task.id] = fresh.activity;
                initialTaskSnapshot = cloneData(fresh.task);
                draftTask = cloneData(fresh.task);
                clearValidationErrors();
                renderFormFields();
                renderChecklist();
                renderSummarySidebar();
                renderRecentActivity();
                renderDirtyState();
                showToast("Task saved.");
            }, async (error) => {
                showToast(error?.message || "The task could not be saved.", true);
                try {
                    const fresh = await liveApi.reloadTask(draftTask.id);
                    state.tasksById[fresh.task.id] = fresh.task;
                    initialTaskSnapshot = cloneData(fresh.task);
                } catch {
                    // Keep the draft on screen
                }
            }).finally(() => {
                if (saveBtn) saveBtn.disabled = false;
                renderDirtyState();
            });
            return;
        }

        state.tasksById[draftTask.id] = cloneData({
            ...draftTask,
            updatedAt: new Date().toISOString()
        });
        state.activityByTaskId[draftTask.id] = [
            {
                id: `act-${Date.now()}`,
                title: `Task details updated (${draftTask.status})`,
                actor: state.currentUser.name,
                timestampLabel: "Just now (demo/local)"
            },
            ...(state.activityByTaskId[draftTask.id] || [])
        ];
        persistStore();
        initialTaskSnapshot = cloneData(state.tasksById[draftTask.id]);
        draftTask = cloneData(state.tasksById[draftTask.id]);
        clearValidationErrors();
        renderFormFields();
        renderRecentActivity();
        renderDirtyState();
        showToast("Saved changes to local demo store (demo/local).");
    });

    document.querySelector("[data-archive-btn]")?.addEventListener("click", () => {
        const nextArchived = !draftTask.isArchived;
        openConfirmDialog(
            nextArchived ? "Archive this task?" : "Restore this task?",
            nextArchived ? "Mark this task as archived in local demo state?" : "Restore this task to active state?",
            () => {
                if (LIVE) {
                    liveApi.setArchived(draftTask.id, nextArchived).then((fresh) => {
                        state.tasksById[fresh.task.id] = fresh.task;
                        state.activityByTaskId[fresh.task.id] = fresh.activity;
                        initialTaskSnapshot = cloneData(fresh.task);
                        draftTask.isArchived = fresh.task.isArchived;
                        draftTask.archivedAt = fresh.task.archivedAt;
                        renderRecentActivity();
                        renderDirtyState();
                        showToast(nextArchived ? "Task archived." : "Task restored.");
                    }, (error) => showToast(error?.message || "The change could not be saved.", true));
                    return;
                }
                draftTask.isArchived = nextArchived;
                draftTask.archivedAt = nextArchived ? new Date().toISOString() : null;
                state.tasksById[draftTask.id] = cloneData(draftTask);
                state.activityByTaskId[draftTask.id] = [
                    {
                        id: `act-${Date.now()}`,
                        title: nextArchived ? "Task archived (demo/local)" : "Task restored (demo/local)",
                        actor: state.currentUser.name,
                        timestampLabel: "Just now (demo/local)"
                    },
                    ...(state.activityByTaskId[draftTask.id] || [])
                ];
                persistStore();
                initialTaskSnapshot = cloneData(draftTask);
                renderRecentActivity();
                renderDirtyState();
                showToast(nextArchived ? "Task archived (demo/local)." : "Task restored (demo/local).");
            }
        );
    });

    confirmDialog?.querySelector("[data-dialog-cancel]")?.addEventListener("click", () => {
        pendingDialogAction = null;
        confirmDialog.close();
    });

    confirmDialog?.querySelector("[data-dialog-confirm]")?.addEventListener("click", () => {
        const fn = pendingDialogAction;
        pendingDialogAction = null;
        confirmDialog.close();
        if (typeof fn === "function") fn();
    });

    document.querySelectorAll("[data-demo-nav], [data-breadcrumb-nav], [data-view-all-activity]").forEach((el) => {
        el.addEventListener("click", (e) => {
            if (LIVE && el.dataset.liveHref) return;
            e.preventDefault();
            const label = el.getAttribute("data-demo-nav") || el.getAttribute("data-breadcrumb-nav") || "Activity";
            showToast(`${label} view (demo/local)`);
        });
    });

    document.querySelector("[data-notifications-btn]")?.addEventListener("click", () => {
        showToast("No new unread alerts (demo/local).");
    });

    document.querySelector("[data-profile-btn]")?.addEventListener("click", () => {
        showToast(`Signed in as ${state.currentUser.name} (${state.currentUser.role})`);
    });
}

function prepareLiveChrome() {
    const projectSelect = form.querySelector("[data-field='projectId']");

    projectSelect.replaceChildren(...state.projects.map((project) => Object.assign(document.createElement("option"), { value: project.id, textContent: project.name })));
    /* A task cannot be moved to another project through the API. */
    projectSelect.disabled = true;

    const statusSelect = form.querySelector("[data-field='status']");
    const prioritySelect = form.querySelector("[data-field='priority']");

    if (![...statusSelect.options].some((option) => option.value === "Cancelled")) {
        statusSelect.append(Object.assign(document.createElement("option"), { value: "Cancelled", textContent: "Cancelled" }));
    }
    if (![...prioritySelect.options].some((option) => option.value === "Urgent")) {
        prioritySelect.prepend(Object.assign(document.createElement("option"), { value: "Urgent", textContent: "Urgent" }));
    }
    /* Labels have no backend endpoint. */
    form.querySelector("[data-labels-list]")?.closest(".tf-field, .tf-form-group, div")?.setAttribute("hidden", "");

    const routes = { Overview: "../dashboard/index.html", Projects: "../projects/index.html", Tasks: "index.html" };

    document.querySelectorAll("[data-demo-nav], [data-breadcrumb-nav]").forEach((el) => {
        const key = el.getAttribute("data-demo-nav") || el.getAttribute("data-breadcrumb-nav");
        const target = routes[key] ?? (key === state.projects[0].name ? `../projects/overview.html?project=${encodeURIComponent(state.projects[0].id)}` : null);

        if (target) {
            el.setAttribute("href", target);
            el.dataset.liveHref = target;
        }
    });
}

function init() {
    if (!root || !form) return;
    if (LIVE) prepareLiveChrome();
    const params = new URLSearchParams(window.location.search);
    const taskId = LIVE ? LIVE.activeTaskId : (params.get("taskId") || "TASK-128");
    const task = state.tasksById[taskId] || state.tasksById["TASK-128"];
    initialTaskSnapshot = cloneData(task);
    draftTask = cloneData(task);
    renderWorkspaceSwitcher();
    renderFormFields();
    renderRecentActivity();
    renderDirtyState();
    bindEvents();
}

init();
