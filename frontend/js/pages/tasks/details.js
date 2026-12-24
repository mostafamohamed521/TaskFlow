/**
 * TaskFlow — page script (03-task-details).
 */

/**
 * TaskFlow — Task Details Implementation (Module 03/13)
 * Safe DOM rendering, schema-versioned localStorage demo persistence,
 * checklist progress calculation, threaded comments, attachment preview,
 * and accessible native <dialog> workflows.
 */

import { isApiMode } from "../../api/client.js";

/* API mode: the task, checklist, comments, attachments and activity come from the backend (services/api/tasks-details-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/tasks-details-live.js") : null;
const LIVE = liveApi ? await liveApi.loadDetails().catch((error) => ({ error, task: null, members: [] })) : null;

const STORAGE_KEY = "taskflow_task_details_v1";

let PROJECT_MEMBERS = [
    { id: "usr-as", name: "Alaa Salem", initials: "AS", avatarClass: "avatar-as" },
    { id: "usr-mk", name: "Maya Khan", initials: "MK", avatarClass: "avatar-mk" },
    { id: "usr-rk", name: "Rami Khoury", initials: "RK", avatarClass: "avatar-rk" },
    { id: "usr-jd", name: "Jenna Diab", initials: "JD", avatarClass: "avatar-jd" },
    { id: "usr-mr", name: "Mostafa R.", initials: "MR", avatarClass: "avatar-mr" }
];

const INITIAL_TASK_STATE = {
    id: "TASK-128",
    project: "Restaurant Website",
    status: "In Review",
    priority: "High",
    title: "Finalize homepage design",
    subtitle: "Polish and finalize the homepage design, ensure key CTAs are consistent, fix spacing, and complete responsive QA.",
    description: "Finalize the homepage design for the Restaurant Website. This includes polishing the hero section (visuals, headline, and supporting copy), ensuring CTA styles and hierarchy are consistent across the page, fixing spacing and alignment issues, and running a final responsive QA pass across desktop, tablet, and mobile breakpoints. The goal is to have a pixel-ready, client-review ready homepage.",
    assigneeNames: ["Alaa Salem", "Maya Khan"],
    startDateIso: "2026-11-08",
    startDateLabel: "Nov 8, 2026",
    dueDateIso: "2026-11-23",
    dueDateLabel: "Nov 23, 2026",
    labels: ["Design", "Homepage", "Client Review"],
    estimatedEffort: "6h",
    isArchived: false,
    checklist: [
        { id: "chk-1", text: "Review desktop hero spacing", completed: true },
        { id: "chk-2", text: "Finalize CTA hierarchy", completed: true },
        { id: "chk-3", text: "Confirm mobile section stacking", completed: true },
        { id: "chk-4", text: "Check image compression", completed: false },
        { id: "chk-5", text: "Sign off with team lead", completed: false }
    ],
    comments: [
        {
            id: "cmt-1",
            author: "Alaa Salem",
            initials: "AS",
            avatarClass: "avatar-as",
            timestamp: "Nov 12, 2026 at 2:14 PM",
            text: "The hero section looks great now! I've finalized the headline and updated the main CTA to match the style guide. Please take a look and let me know if anything else stands out.",
            replies: []
        },
        {
            id: "cmt-2",
            author: "Maya Khan",
            initials: "MK",
            avatarClass: "avatar-mk",
            timestamp: "Nov 12, 2026 at 3:27 PM",
            text: "Just reviewed on mobile \u2014 the section stacking is working well. I added a few minor spacing notes in the attached review file, but overall it's in great shape.",
            replies: []
        },
        {
            id: "cmt-3",
            author: "Rami Khoury",
            initials: "RK",
            avatarClass: "avatar-rk",
            timestamp: "Nov 12, 2026 at 4:06 PM",
            text: "Thanks both! I've addressed the spacing notes and re-uploaded the updated design (v2). Ready for a final review from the team lead.",
            replies: []
        },
        {
            id: "cmt-4",
            author: "Jenna Diab",
            initials: "JD",
            avatarClass: "avatar-jd",
            timestamp: "Nov 12, 2026 at 5:18 PM",
            text: "Reviewed the latest version and it's good to go from my side. Moving this to In Review for the client's feedback.",
            replies: []
        }
    ],
    attachments: [
        {
            id: "att-1",
            name: "homepage-v2.fig",
            kindBadge: "FIG",
            badgeClass: "badge-fig",
            meta: "Figma File \u2022 24.8 MB",
            summary: "Updated homepage artboards (1440px desktop, 768px tablet, 390px mobile) with refined hero spacing and primary CTA tokens."
        },
        {
            id: "att-2",
            name: "hero-assets.zip",
            kindBadge: "ZIP",
            badgeClass: "badge-zip",
            meta: "ZIP Archive \u2022 12.4 MB",
            summary: "Compressed WebP & SVG visual assets prepared for Restaurant Website hero and featured dish banners."
        },
        {
            id: "att-3",
            name: "review-notes.pdf",
            kindBadge: "PDF",
            badgeClass: "badge-pdf",
            meta: "PDF Document \u2022 1.3 MB",
            summary: "QA and responsive breakpoint review checklist notes compiled by Maya Khan and Alaa Salem."
        }
    ],
    relatedTasks: [
        { id: "TASK-124", title: "Prepare assets for client review", badge: "Completed", badgeClass: "status-done" },
        { id: "TASK-127", title: "Set up client review access", badge: "In Progress", badgeClass: "status-in-progress" }
    ],
    activity: [
        {
            id: "act-1",
            title: "Status changed to In Review",
            meta: "by Jenna Diab \u2022 Nov 12, 2026 at 5:18 PM"
        },
        {
            id: "act-2",
            title: "Attachment uploaded: homepage-v2.fig",
            meta: "by Rami Khoury \u2022 Nov 12, 2026 at 4:06 PM"
        },
        {
            id: "act-3",
            title: "Comment added",
            meta: "by Maya Khan \u2022 Nov 12, 2026 at 3:27 PM"
        },
        {
            id: "act-4",
            title: "Assignees updated: Alaa Salem, Maya Khan",
            meta: "by Alaa Salem \u2026 Nov 12, 2026 at 2:10 PM"
        },
        {
            id: "act-5",
            title: "Checklist item completed: Confirm mobile section stacking",
            meta: "by Alaa Salem \u2022 Nov 12, 2026 at 2:05 PM"
        }
    ]
};

if (LIVE) {
    PROJECT_MEMBERS = LIVE.members;
}

const uiState = {
    task: null,
    activeTab: "comments",
    role: "editor",
    replyingToCommentId: null
};

const els = {
    sidebar: document.getElementById("appSidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    mobileMenuBtn: document.getElementById("mobileMenuBtn"),
    workspaceSwitcherBtn: document.getElementById("workspaceSwitcherBtn"),
    workspacePopover: document.getElementById("workspacePopover"),
    workspacePlanPill: document.getElementById("workspacePlanPill"),
    notificationBtn: document.getElementById("notificationBtn"),
    notificationPopover: document.getElementById("notificationPopover"),
    userMenuBtn: document.getElementById("userMenuBtn"),
    userMenuPopover: document.getElementById("userMenuPopover"),
    resetTaskDemoBtn: document.getElementById("resetTaskDemoBtn"),
    breadcrumbProjectLink: document.getElementById("breadcrumbProjectLink"),
    breadcrumbTaskKey: document.getElementById("breadcrumbTaskKey"),
    taskHeroTitle: document.getElementById("taskHeroTitle"),
    heroTaskKey: document.getElementById("heroTaskKey"),
    heroStatusBadge: document.getElementById("heroStatusBadge"),
    heroProjectName: document.getElementById("heroProjectName"),
    heroSubtitle: document.getElementById("heroSubtitle"),
    openEditTaskBtn: document.getElementById("openEditTaskBtn"),
    copyTaskLinkBtn: document.getElementById("copyTaskLinkBtn"),
    copyLinkLabel: document.getElementById("copyLinkLabel"),
    openArchiveTaskBtn: document.getElementById("openArchiveTaskBtn"),
    archiveBtnLabel: document.getElementById("archiveBtnLabel"),
    taskDescriptionBody: document.getElementById("taskDescriptionBody"),
    checklistCounterLabel: document.getElementById("checklistCounterLabel"),
    checklistProgressBar: document.getElementById("checklistProgressBar"),
    checklistProgressFill: document.getElementById("checklistProgressFill"),
    checklistItemsList: document.getElementById("checklistItemsList"),
    addChecklistForm: document.getElementById("addChecklistForm"),
    newChecklistInput: document.getElementById("newChecklistInput"),
    commentsTabLabel: document.getElementById("commentsTabLabel"),
    attachmentsTabLabel: document.getElementById("attachmentsTabLabel"),
    collabPanelComments: document.getElementById("collabPanelComments"),
    collabPanelAttachments: document.getElementById("collabPanelAttachments"),
    collabPanelActivity: document.getElementById("collabPanelActivity"),
    commentComposerForm: document.getElementById("commentComposerForm"),
    newCommentInput: document.getElementById("newCommentInput"),
    attachFromComposerBtn: document.getElementById("attachFromComposerBtn"),
    commentsThreadList: document.getElementById("commentsThreadList"),
    tabAttachmentsList: document.getElementById("tabAttachmentsList"),
    tabActivityList: document.getElementById("tabActivityList"),
    addAttachmentForm: document.getElementById("addAttachmentForm"),
    newAttachmentNameInput: document.getElementById("newAttachmentNameInput"),
    infoStatusSlot: document.getElementById("infoStatusSlot"),
    infoPrioritySlot: document.getElementById("infoPrioritySlot"),
    infoAssigneesSlot: document.getElementById("infoAssigneesSlot"),
    infoStartDateSlot: document.getElementById("infoStartDateSlot"),
    infoDueDateSlot: document.getElementById("infoDueDateSlot"),
    infoLabelsSlot: document.getElementById("infoLabelsSlot"),
    infoEstimateSlot: document.getElementById("infoEstimateSlot"),
    openTimerModuleBtn: document.getElementById("openTimerModuleBtn"),
    railActivityTimeline: document.getElementById("railActivityTimeline"),
    railAttachmentCount: document.getElementById("railAttachmentCount"),
    railAttachmentsList: document.getElementById("railAttachmentsList"),
    relatedTasksList: document.getElementById("relatedTasksList"),
    editTaskDialog: document.getElementById("editTaskDialog"),
    editTaskForm: document.getElementById("editTaskForm"),
    editTitleInput: document.getElementById("editTitleInput"),
    editTitleError: document.getElementById("editTitleError"),
    editStatusSelect: document.getElementById("editStatusSelect"),
    editPrioritySelect: document.getElementById("editPrioritySelect"),
    editStartDateInput: document.getElementById("editStartDateInput"),
    editDueDateInput: document.getElementById("editDueDateInput"),
    editDueDateError: document.getElementById("editDueDateError"),
    editAssigneesGroup: document.getElementById("editAssigneesGroup"),
    editDescriptionInput: document.getElementById("editDescriptionInput"),
    closeEditDialogBtn: document.getElementById("closeEditDialogBtn"),
    cancelEditTaskBtn: document.getElementById("cancelEditTaskBtn"),
    archiveTaskDialog: document.getElementById("archiveTaskDialog"),
    archiveDialogMessage: document.getElementById("archiveDialogMessage"),
    closeArchiveDialogBtn: document.getElementById("closeArchiveDialogBtn"),
    cancelArchiveBtn: document.getElementById("cancelArchiveBtn"),
    confirmArchiveBtn: document.getElementById("confirmArchiveBtn"),
    attachmentPreviewDialog: document.getElementById("attachmentPreviewDialog"),
    attachmentPreviewTitle: document.getElementById("attachmentPreviewTitle"),
    attachmentPreviewBody: document.getElementById("attachmentPreviewBody"),
    closeAttachmentDialogBtn: document.getElementById("closeAttachmentDialogBtn"),
    doneAttachmentPreviewBtn: document.getElementById("doneAttachmentPreviewBtn"),
    toastRegion: document.getElementById("toastRegion")
};

/* ======================================================================
   PERSISTENCE & ACTIVITY LOGGING
   ====================================================================== */
function loadTaskState() {
    if (LIVE) {
        uiState.task = LIVE.task;
        return;
    }
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            uiState.task = structuredClone(INITIAL_TASK_STATE);
            persistTaskState();
            return;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.version !== 1 || !parsed.task) {
            throw new Error("Invalid task details schema");
        }
        uiState.task = parsed.task;
    } catch (_err) {
        uiState.task = structuredClone(INITIAL_TASK_STATE);
        persistTaskState();
    }
}

function persistTaskState() {
    if (LIVE) {
        return;
    }
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
            version: 1,
            savedAt: new Date().toISOString(),
            task: uiState.task
        }));
    } catch (_err) {
        // Ignore storage quota errors in restricted contexts
    }
}

function appendActivity(title, actor = "Mostafa R.") {
    if (LIVE) {
        return;
    }
    const nowLabel = "Just now (Local Demo)";
    uiState.task.activity.unshift({
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        meta: `by ${actor} \u2022 ${nowLabel}`
    });
}

/** Runs a live write, then reloads the slice the server owns. Shows the server's message on failure. */
async function liveWrite(action, slices, successMessage) {
    try {
        await action();
        for (const slice of [].concat(slices)) {
            await liveApi.reloadSlice(uiState.task, slice);
        }
        renderAll();
        if (successMessage) {
            showToast(successMessage);
        }
        return true;
    } catch (error) {
        showToast(error?.message || "The change could not be saved.");
        try {
            await liveApi.reloadSlice(uiState.task, "task");
            await liveApi.reloadSlice(uiState.task, "comments");
            await liveApi.reloadSlice(uiState.task, "attachments");
            renderAll();
        } catch {
            // Keep what is on screen
        }
        return false;
    }
}

function canEdit() {
    if (LIVE && uiState.task.canEdit === false) {
        return false;
    }
    return uiState.role === "editor" && !uiState.task.isArchived;
}

/* ======================================================================
   SAFE DOM BUILDERS
   ====================================================================== */
function createSvg(paths, size = 16) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    paths.forEach((p) => {
        const node = document.createElementNS("http://www.w3.org/2000/svg", p.tag);
        Object.entries(p.attrs).forEach(([k, v]) => node.setAttribute(k, v));
        svg.appendChild(node);
    });
    return svg;
}

function getStatusClass(status) {
    switch (status) {
        case "Done":
            return "status-done";
        case "In Progress":
            return "status-in-progress";
        case "To Do":
            return "status-to-do";
        default:
            return "status-in-review";
    }
}

function getMemberMeta(name) {
    return PROJECT_MEMBERS.find((m) => m.name === name) || {
        name,
        initials: name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
        avatarClass: "avatar-mr"
    };
}

function formatIsoDateToShort(isoStr) {
    if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) {
        return isoStr || "";
    }
    const [y, m, d] = isoStr.split("-").map(Number);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[m - 1] || "Nov"} ${d}, ${y}`;
}

/* ======================================================================
   RENDER FUNCTIONS
   ====================================================================== */
function renderHeroAndMeta() {
    const t = uiState.task;
    document.title = `TaskFlow \u2014 Task Details (${t.id})`;
    els.breadcrumbProjectLink.textContent = t.project;
    els.breadcrumbTaskKey.textContent = t.id;

    els.taskHeroTitle.textContent = t.title;
    els.heroTaskKey.textContent = t.id;
    els.heroStatusBadge.textContent = t.isArchived ? "Archived" : t.status;
    els.heroStatusBadge.className = `status-pill ${t.isArchived ? "status-to-do" : getStatusClass(t.status)}`;
    els.heroProjectName.textContent = t.project;
    els.heroSubtitle.textContent = t.subtitle;
    els.taskDescriptionBody.textContent = t.description;

    els.openEditTaskBtn.disabled = !canEdit();
    els.openArchiveTaskBtn.disabled = uiState.role !== "editor";
    els.archiveBtnLabel.textContent = t.isArchived ? "Archived" : "Archive";

    // Right Info Rail
    while (els.infoStatusSlot.firstChild) els.infoStatusSlot.removeChild(els.infoStatusSlot.firstChild);
    const statusPill = document.createElement("span");
    statusPill.className = `status-pill ${getStatusClass(t.status)}`;
    statusPill.textContent = t.status;
    els.infoStatusSlot.appendChild(statusPill);

    while (els.infoPrioritySlot.firstChild) els.infoPrioritySlot.removeChild(els.infoPrioritySlot.firstChild);
    const prioSpan = document.createElement("span");
    prioSpan.className = "priority-high-badge";
    prioSpan.textContent = `\u2191 ${t.priority}`;
    els.infoPrioritySlot.appendChild(prioSpan);

    while (els.infoAssigneesSlot.firstChild) els.infoAssigneesSlot.removeChild(els.infoAssigneesSlot.firstChild);
    t.assigneeNames.forEach((name) => {
        const member = getMemberMeta(name);
        const chip = document.createElement("span");
        chip.className = "assignee-chip";
        const av = document.createElement("span");
        av.className = `avatar-circle ${member.avatarClass}`;
        av.textContent = member.initials;
        const txt = document.createElement("span");
        txt.textContent = member.name;
        chip.appendChild(av);
        chip.appendChild(txt);
        els.infoAssigneesSlot.appendChild(chip);
    });

    while (els.infoStartDateSlot.firstChild) els.infoStartDateSlot.removeChild(els.infoStartDateSlot.firstChild);
    const startWrap = document.createElement("span");
    startWrap.className = "date-inline";
    startWrap.appendChild(createSvg([
        { tag: "rect", attrs: { x: "3", y: "4", width: "18", height: "18", rx: "3" } },
        { tag: "line", attrs: { x1: "16", y1: "2", x2: "16", y2: "6" } },
        { tag: "line", attrs: { x1: "8", y1: "2", x2: "8", y2: "6" } },
        { tag: "line", attrs: { x1: "3", y1: "10", x2: "21", y2: "10" } }
    ], 14));
    const startTxt = document.createElement("span");
    startTxt.textContent = t.startDateLabel;
    startWrap.appendChild(startTxt);
    els.infoStartDateSlot.appendChild(startWrap);

    while (els.infoDueDateSlot.firstChild) els.infoDueDateSlot.removeChild(els.infoDueDateSlot.firstChild);
    const dueWrap = document.createElement("span");
    dueWrap.className = "date-inline";
    dueWrap.appendChild(createSvg([
        { tag: "rect", attrs: { x: "3", y: "4", width: "18", height: "18", rx: "3" } },
        { tag: "line", attrs: { x1: "16", y1: "2", x2: "16", y2: "6" } },
        { tag: "line", attrs: { x1: "8", y1: "2", x2: "8", y2: "6" } },
        { tag: "line", attrs: { x1: "3", y1: "10", x2: "21", y2: "10" } }
    ], 14));
    const dueTxt = document.createElement("span");
    dueTxt.textContent = t.dueDateLabel;
    dueWrap.appendChild(dueTxt);
    els.infoDueDateSlot.appendChild(dueWrap);

    while (els.infoLabelsSlot.firstChild) els.infoLabelsSlot.removeChild(els.infoLabelsSlot.firstChild);
    t.labels.forEach((lbl) => {
        const chip = document.createElement("span");
        const normalized = lbl.toLowerCase().replace(/\s+/g, "-");
        const cls = ["design", "homepage", "client-review"].includes(normalized) ? `label-${normalized}` : "label-default";
        chip.className = `label-chip ${cls}`;
        chip.textContent = lbl;
        els.infoLabelsSlot.appendChild(chip);
    });

    while (els.infoEstimateSlot.firstChild) els.infoEstimateSlot.removeChild(els.infoEstimateSlot.firstChild);
    const estWrap = document.createElement("span");
    estWrap.className = "date-inline";
    estWrap.appendChild(createSvg([
        { tag: "circle", attrs: { cx: "12", cy: "12", r: "9" } },
        { tag: "polyline", attrs: { points: "12 7 12 12 15 14" } }
    ], 14));
    const estTxt = document.createElement("span");
    estTxt.textContent = t.estimatedEffort;
    estWrap.appendChild(estTxt);
    els.infoEstimateSlot.appendChild(estWrap);
}

function renderChecklist() {
    const items = uiState.task.checklist;
    const total = items.length;
    const completedCount = items.filter((i) => i.completed).length;
    const pct = total === 0 ? 0 : Math.round((completedCount / total) * 100);

    els.checklistCounterLabel.textContent = `${completedCount} of ${total} complete`;
    els.checklistProgressFill.style.width = `${pct}%`;
    els.checklistProgressBar.setAttribute("aria-valuenow", String(pct));

    while (els.checklistItemsList.firstChild) {
        els.checklistItemsList.removeChild(els.checklistItemsList.firstChild);
    }

    items.forEach((item) => {
        const li = document.createElement("li");
        li.className = `checklist-item-row${item.completed ? " is-done" : ""}`;

        const lbl = document.createElement("label");
        lbl.className = "checklist-label-wrap";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "tf-checkbox";
        cb.checked = item.completed;
        cb.disabled = !canEdit();
        cb.setAttribute("aria-label", item.title || "Checklist item");
        cb.addEventListener("change", () => {
            if (LIVE) {
                liveWrite(() => liveApi.live.setChecklist(uiState.task, item.id, cb.checked), ["checklist"], `${cb.checked ? "Completed" : "Reopened"} "${item.text}".`);
                return;
            }
            item.completed = cb.checked;
            appendActivity(
                `Checklist item ${item.completed ? "completed" : "reopened"}: ${item.text}`
            );
            persistTaskState();
            renderChecklist();
            renderActivityLists();
            showToast(`${item.completed ? "Completed" : "Reopened"} "${item.text}".`);
        });

        const span = document.createElement("span");
        span.textContent = item.text;

        lbl.appendChild(cb);
        lbl.appendChild(span);
        li.appendChild(lbl);
        els.checklistItemsList.appendChild(li);
    });
}

function renderComments() {
    const comments = uiState.task.comments;
    els.commentsTabLabel.textContent = `Comments (${comments.length})`;

    while (els.commentsThreadList.firstChild) {
        els.commentsThreadList.removeChild(els.commentsThreadList.firstChild);
    }

    comments.forEach((cmt) => {
        const entry = document.createElement("article");
        entry.className = "comment-entry";

        const avatar = document.createElement("span");
        avatar.className = `avatar-circle ${cmt.avatarClass}`;
        avatar.textContent = cmt.initials;
        avatar.setAttribute("aria-hidden", "true");

        const col = document.createElement("div");
        col.className = "comment-content-col";

        const metaLine = document.createElement("div");
        metaLine.className = "comment-meta-line";

        const authorTime = document.createElement("div");
        authorTime.className = "comment-author-time";

        const authorEl = document.createElement("span");
        authorEl.className = "comment-author";
        authorEl.textContent = cmt.author;

        const timeEl = document.createElement("span");
        timeEl.className = "comment-timestamp";
        timeEl.textContent = cmt.timestamp;

        authorTime.appendChild(authorEl);
        authorTime.appendChild(timeEl);
        metaLine.appendChild(authorTime);

        const bodyP = document.createElement("p");
        bodyP.className = "comment-body-text";
        bodyP.textContent = cmt.text;

        const replyBtn = document.createElement("button");
        replyBtn.type = "button";
        replyBtn.className = "comment-reply-btn";
        replyBtn.appendChild(createSvg([
            { tag: "polyline", attrs: { points: "9 17 4 12 9 7" } },
            { tag: "path", attrs: { d: "M20 18v-2a4 4 0 0 0-4-4H4" } }
        ], 13));
        const replyTxt = document.createElement("span");
        replyTxt.textContent = "Reply";
        replyBtn.appendChild(replyTxt);
        replyBtn.addEventListener("click", () => {
            uiState.replyingToCommentId = uiState.replyingToCommentId === cmt.id ? null : cmt.id;
            renderComments();
        });

        col.appendChild(metaLine);
        col.appendChild(bodyP);
        if (!LIVE) {
            /* The backend stores flat comments, so there are no threaded replies in API mode. */
            col.appendChild(replyBtn);
        }

        if (Array.isArray(cmt.replies) && cmt.replies.length > 0) {
            const nestedWrap = document.createElement("div");
            nestedWrap.className = "comment-replies-nested";
            cmt.replies.forEach((rep) => {
                const rDiv = document.createElement("div");
                const rHead = document.createElement("div");
                rHead.style.fontSize = "12px";
                rHead.style.fontWeight = "600";
                rHead.textContent = `${rep.author} \u2022 ${rep.timestamp}`;
                const rText = document.createElement("p");
                rText.className = "comment-body-text";
                rText.style.margin = "2px 0 0 0";
                rText.textContent = rep.text;
                rDiv.appendChild(rHead);
                rDiv.appendChild(rText);
                nestedWrap.appendChild(rDiv);
            });
            col.appendChild(nestedWrap);
        }

        if (uiState.replyingToCommentId === cmt.id) {
            const rForm = document.createElement("form");
            rForm.className = "reply-inline-form";
            const rInput = document.createElement("input");
            rInput.type = "text";
            rInput.className = "reply-inline-input";
            rInput.placeholder = `Reply to ${cmt.author}...`;
            rInput.setAttribute("aria-label", `Reply to ${cmt.author}`);
            const rSubmit = document.createElement("button");
            rSubmit.type = "submit";
            rSubmit.className = "btn-mini-add";
            rSubmit.textContent = "Reply";

            rForm.appendChild(rInput);
            rForm.appendChild(rSubmit);
            rForm.addEventListener("submit", (ev) => {
                ev.preventDefault();
                const val = rInput.value.trim();
                if (!val) return;
                cmt.replies.push({
                    id: `rep-${Date.now()}`,
                    author: "Mostafa R.",
                    timestamp: "Just now",
                    text: val
                });
                uiState.replyingToCommentId = null;
                appendActivity(`Replied to ${cmt.author}'s comment`);
                persistTaskState();
                renderComments();
                renderActivityLists();
                showToast("Reply posted (Local Demo).");
            });
            col.appendChild(rForm);
        }

        entry.appendChild(avatar);
        entry.appendChild(col);
        els.commentsThreadList.appendChild(entry);
    });
}

function buildAttachmentRowElement(att) {
    const row = document.createElement("div");
    row.className = "attachment-row";

    const left = document.createElement("div");
    left.className = "attachment-left";

    const badge = document.createElement("span");
    badge.className = `attachment-type-badge ${att.badgeClass}`;
    badge.textContent = att.kindBadge;

    const infoCol = document.createElement("div");
    infoCol.style.minWidth = "0";

    const nameDiv = document.createElement("div");
    nameDiv.className = "attachment-name";
    nameDiv.textContent = att.name;

    const subDiv = document.createElement("div");
    subDiv.className = "attachment-sub";
    subDiv.textContent = att.meta;

    infoCol.appendChild(nameDiv);
    infoCol.appendChild(subDiv);
    left.appendChild(badge);
    left.appendChild(infoCol);

    const actions = document.createElement("div");
    actions.className = "attachment-actions";

    const previewBtn = document.createElement("button");
    previewBtn.type = "button";
    previewBtn.className = "link-action-btn";
    previewBtn.textContent = "Preview";
    previewBtn.addEventListener("click", () => openAttachmentPreview(att));

    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "link-action-btn";
    dlBtn.textContent = "\u2193 Download";
    dlBtn.addEventListener("click", () => {
        if (LIVE) {
            liveApi.live.download(att.id).catch((error) => showToast(error?.message || "Download failed."));
            return;
        }
        showToast(`Demo download triggered for ${att.name} (local metadata only).`);
    });

    actions.appendChild(previewBtn);
    actions.appendChild(dlBtn);

    row.appendChild(left);
    row.appendChild(actions);
    return row;
}

function renderAttachments() {
    const list = uiState.task.attachments;
    els.attachmentsTabLabel.textContent = `Attachments (${list.length})`;
    els.railAttachmentCount.textContent = String(list.length);

    while (els.railAttachmentsList.firstChild) {
        els.railAttachmentsList.removeChild(els.railAttachmentsList.firstChild);
    }
    while (els.tabAttachmentsList.firstChild) {
        els.tabAttachmentsList.removeChild(els.tabAttachmentsList.firstChild);
    }

    list.forEach((att) => {
        els.railAttachmentsList.appendChild(buildAttachmentRowElement(att));
        els.tabAttachmentsList.appendChild(buildAttachmentRowElement(att));
    });
}

function renderRelatedTasks() {
    while (els.relatedTasksList.firstChild) {
        els.relatedTasksList.removeChild(els.relatedTasksList.firstChild);
    }

    uiState.task.relatedTasks.forEach((rel) => {
        const a = document.createElement("a");
        a.href = `#${rel.id.toLowerCase()}`;
        a.className = "related-task-row";
        a.addEventListener("click", (ev) => {
            ev.preventDefault();
            if (LIVE && rel.taskId) {
                location.assign(`details.html?task=${encodeURIComponent(rel.taskId)}`);
                return;
            }
            showToast(`Related task hook: ${rel.id} \u2014 ${rel.title} (${rel.badge}).`);
        });

        const left = document.createElement("span");
        left.className = "related-task-left";

        const idSpan = document.createElement("span");
        idSpan.className = "related-task-id";
        idSpan.textContent = rel.id;

        const titleSpan = document.createElement("span");
        titleSpan.className = "related-task-title";
        titleSpan.textContent = rel.title;

        left.appendChild(idSpan);
        left.appendChild(titleSpan);

        const badge = document.createElement("span");
        badge.className = `status-pill ${rel.badgeClass}`;
        badge.textContent = rel.badge;

        a.appendChild(left);
        a.appendChild(badge);
        els.relatedTasksList.appendChild(a);
    });
}

function buildActivityListItems(targetUl) {
    while (targetUl.firstChild) {
        targetUl.removeChild(targetUl.firstChild);
    }

    uiState.task.activity.forEach((act) => {
        const li = document.createElement("li");
        li.className = "activity-item";

        const dot = document.createElement("span");
        dot.className = "activity-dot";
        dot.setAttribute("aria-hidden", "true");

        const col = document.createElement("div");
        const titleDiv = document.createElement("div");
        titleDiv.className = "activity-title";
        titleDiv.textContent = act.title;

        const metaDiv = document.createElement("div");
        metaDiv.className = "activity-meta";
        metaDiv.textContent = act.meta;

        col.appendChild(titleDiv);
        col.appendChild(metaDiv);

        li.appendChild(dot);
        li.appendChild(col);
        targetUl.appendChild(li);
    });
}

function renderActivityLists() {
    buildActivityListItems(els.railActivityTimeline);
    buildActivityListItems(els.tabActivityList);
}

function switchCollabTab(tabName) {
    uiState.activeTab = tabName;

    document.querySelectorAll("[data-collab-tab]").forEach((btn) => {
        const active = btn.dataset.collabTab === tabName;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));
    });

    els.collabPanelComments.hidden = tabName !== "comments";
    els.collabPanelAttachments.hidden = tabName !== "attachments";
    els.collabPanelActivity.hidden = tabName !== "activity";
}

function renderAll() {
    renderHeroAndMeta();
    renderChecklist();
    renderComments();
    renderAttachments();
    renderRelatedTasks();
    renderActivityLists();
}

/* ======================================================================
   MODALS, VALIDATION & ACTIONS
   ====================================================================== */
function openEditModal() {
    const t = uiState.task;
    els.editTitleInput.value = t.title;
    els.editTitleError.hidden = true;
    els.editTitleInput.removeAttribute("aria-invalid");

    els.editStatusSelect.value = t.status;
    els.editPrioritySelect.value = t.priority;
    els.editStartDateInput.value = t.startDateIso;
    els.editDueDateInput.value = t.dueDateIso;
    els.editDueDateError.hidden = true;
    els.editDueDateInput.removeAttribute("aria-invalid");
    els.editDescriptionInput.value = t.description;

    while (els.editAssigneesGroup.firstChild) {
        els.editAssigneesGroup.removeChild(els.editAssigneesGroup.firstChild);
    }

    PROJECT_MEMBERS.forEach((member) => {
        const lbl = document.createElement("label");
        lbl.className = "checklist-label-wrap";
        lbl.style.flex = "0 1 auto";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "tf-checkbox";
        cb.value = LIVE ? member.id : member.name;
        cb.checked = LIVE ? t.assigneeIds.includes(member.id) : t.assigneeNames.includes(member.name);

        const txt = document.createElement("span");
        txt.textContent = member.name;

        lbl.appendChild(cb);
        lbl.appendChild(txt);
        els.editAssigneesGroup.appendChild(lbl);
    });

    els.editTaskDialog.showModal();
    els.editTitleInput.focus();
}

function handleEditFormSubmit(event) {
    event.preventDefault();

    const nextTitle = els.editTitleInput.value.trim();
    const nextStart = els.editStartDateInput.value;
    const nextDue = els.editDueDateInput.value;

    let firstInvalid = null;

    if (!nextTitle) {
        els.editTitleError.textContent = "Task title is required.";
        els.editTitleError.hidden = false;
        els.editTitleInput.setAttribute("aria-invalid", "true");
        firstInvalid = firstInvalid || els.editTitleInput;
    } else {
        els.editTitleError.hidden = true;
        els.editTitleInput.removeAttribute("aria-invalid");
    }

    if (nextStart && nextDue && nextDue < nextStart) {
        els.editDueDateError.textContent = "Due date cannot be earlier than start date.";
        els.editDueDateError.hidden = false;
        els.editDueDateInput.setAttribute("aria-invalid", "true");
        firstInvalid = firstInvalid || els.editDueDateInput;
    } else {
        els.editDueDateError.hidden = true;
        els.editDueDateInput.removeAttribute("aria-invalid");
    }

    if (firstInvalid) {
        firstInvalid.focus();
        return;
    }

    const selectedAssignees = Array.from(
        els.editAssigneesGroup.querySelectorAll("input[type='checkbox']:checked")
    ).map((cb) => cb.value);

    const prevStatus = uiState.task.status;
    const nextStatus = els.editStatusSelect.value;

    if (LIVE) {
        els.editTaskDialog.close();
        liveWrite(() => liveApi.live.save(uiState.task, {
            title: nextTitle,
            status: nextStatus,
            priority: els.editPrioritySelect.value,
            startDate: nextStart,
            dueDate: nextDue,
            description: els.editDescriptionInput.value.trim(),
            assigneeIds: selectedAssignees
        }), ["task"], "Task changes saved.");
        return;
    }

    uiState.task.title = nextTitle;
    uiState.task.status = nextStatus;
    uiState.task.priority = els.editPrioritySelect.value;
    uiState.task.startDateIso = nextStart;
    uiState.task.startDateLabel = formatIsoDateToShort(nextStart);
    uiState.task.dueDateIso = nextDue;
    uiState.task.dueDateLabel = formatIsoDateToShort(nextDue);
    uiState.task.assigneeNames = selectedAssignees.length > 0 ? selectedAssignees : ["Alaa Salem"];
    uiState.task.description = els.editDescriptionInput.value.trim() || uiState.task.description;

    if (prevStatus !== nextStatus) {
        appendActivity(`Status changed to ${nextStatus}`);
    } else {
        appendActivity("Task details updated");
    }

    persistTaskState();
    els.editTaskDialog.close();
    renderAll();
    showToast("Task changes saved to local demo store.");
}

function openAttachmentPreview(att) {
    els.attachmentPreviewTitle.textContent = att.name;
    while (els.attachmentPreviewBody.firstChild) {
        els.attachmentPreviewBody.removeChild(els.attachmentPreviewBody.firstChild);
    }

    const metaP = document.createElement("p");
    metaP.style.margin = "0 0 10px 0";
    metaP.style.fontWeight = "600";
    metaP.textContent = `File Type & Size: ${att.meta}`;

    const descP = document.createElement("p");
    descP.style.margin = "0";
    descP.textContent = att.summary;

    els.attachmentPreviewBody.appendChild(metaP);
    els.attachmentPreviewBody.appendChild(descP);
    els.attachmentPreviewDialog.showModal();
}

function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast-item";
    toast.setAttribute("role", "status");

    const icon = createSvg([
        { tag: "circle", attrs: { cx: "12", cy: "12", r: "10" } },
        { tag: "polyline", attrs: { points: "9 12 11 14 15 10" } }
    ], 17);
    icon.style.flexShrink = "0";

    const span = document.createElement("span");
    span.textContent = message;

    toast.appendChild(icon);
    toast.appendChild(span);
    els.toastRegion.appendChild(toast);

    window.setTimeout(() => {
        toast.remove();
    }, 3800);
}

/* ======================================================================
   EVENT BINDINGS
   ====================================================================== */
function bindEvents() {
    // Mobile drawer
    els.mobileMenuBtn?.addEventListener("click", () => {
        const open = els.sidebar.classList.toggle("is-open");
        els.sidebarBackdrop.classList.toggle("is-open", open);
        els.mobileMenuBtn.setAttribute("aria-expanded", String(open));
    });

    els.sidebarBackdrop.addEventListener("click", () => {
        els.sidebar.classList.remove("is-open");
        els.sidebarBackdrop.classList.remove("is-open");
        els.mobileMenuBtn.setAttribute("aria-expanded", "false");
    });

    // Route placeholders
    document.querySelectorAll("[data-route]").forEach((el) => {
        el.addEventListener("click", (ev) => {
            ev.preventDefault();
            els.sidebar?.classList.remove("is-open");
            els.sidebarBackdrop?.classList.remove("is-open");
            if (LIVE) {
                location.assign(el.id === "breadcrumbProjectLink" ? `../projects/overview.html?project=${encodeURIComponent(uiState.task.projectId)}` : "../dashboard/index.html");
                return;
            }
            const route = el.dataset.route;
            if (route === "Tasks") {
                showToast("Currently viewing Task Details (TASK-128).");
            } else {
                showToast(`Demo route "${route}" \u2014 active view is Task Details (TASK-128).`);
            }
        });
    });

    // Hero actions
    els.openEditTaskBtn.addEventListener("click", openEditModal);

    els.copyTaskLinkBtn.addEventListener("click", () => {
        const shareUrl = `${window.location.origin}${window.location.pathname}?task=${encodeURIComponent(uiState.task.id)}`;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            navigator.clipboard.writeText(shareUrl).catch(() => {});
        }
        els.copyLinkLabel.textContent = "Copied!";
        showToast(`Copied link for ${uiState.task.id} to clipboard.`);
        window.setTimeout(() => {
            els.copyLinkLabel.textContent = "Copy Link";
        }, 2000);
    });

    els.openArchiveTaskBtn.addEventListener("click", () => {
        if (LIVE && uiState.task.isArchived) {
            liveWrite(() => liveApi.live.restore(uiState.task), ["task"], `${uiState.task.id} restored.`);
            return;
        }
        if (uiState.task.isArchived) {
            showToast("TASK-128 is already marked archived in this demo.");
            return;
        }
        els.archiveDialogMessage.textContent = `Archive "${uiState.task.title}" (${uiState.task.id}) in this local demo? Active task lists and Kanban boards will hide archived tasks.`;
        els.archiveTaskDialog.showModal();
    });

    els.confirmArchiveBtn.addEventListener("click", () => {
        if (LIVE) {
            els.archiveTaskDialog.close();
            liveWrite(() => liveApi.live.archive(uiState.task), ["task"], `${uiState.task.id} archived.`);
            return;
        }
        uiState.task.isArchived = true;
        appendActivity("Task archived (Local Demo)");
        persistTaskState();
        els.archiveTaskDialog.close();
        renderAll();
        showToast("TASK-128 archived in local demo state.");
    });

    els.cancelArchiveBtn.addEventListener("click", () => els.archiveTaskDialog.close());
    els.closeArchiveDialogBtn.addEventListener("click", () => els.archiveTaskDialog.close());

    // Edit dialog handlers
    els.editTaskForm.addEventListener("submit", handleEditFormSubmit);
    els.cancelEditTaskBtn.addEventListener("click", () => els.editTaskDialog.close());
    els.closeEditDialogBtn.addEventListener("click", () => els.editTaskDialog.close());

    // Attachment preview dialog handlers
    els.closeAttachmentDialogBtn.addEventListener("click", () => els.attachmentPreviewDialog.close());
    els.doneAttachmentPreviewBtn.addEventListener("click", () => els.attachmentPreviewDialog.close());

    // Add checklist item
    els.addChecklistForm.addEventListener("submit", (ev) => {
        ev.preventDefault();
        if (!canEdit()) return;
        const val = els.newChecklistInput.value.trim();
        if (!val) return;
        if (LIVE) {
            els.newChecklistInput.value = "";
            liveWrite(() => liveApi.live.addChecklist(uiState.task, val), ["checklist"], "Subtask added to checklist.");
            return;
        }
        uiState.task.checklist.push({
            id: `chk-${Date.now()}`,
            text: val,
            completed: false
        });
        els.newChecklistInput.value = "";
        appendActivity(`Checklist item added: ${val}`);
        persistTaskState();
        renderChecklist();
        renderActivityLists();
        showToast("Subtask added to checklist.");
    });

    // Collaboration tabs
    document.querySelectorAll("[data-collab-tab]").forEach((btn) => {
        btn.addEventListener("click", () => switchCollabTab(btn.dataset.collabTab));
    });

    // Comment composer
    els.commentComposerForm.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const val = els.newCommentInput.value.trim();
        if (!val) return;
        if (LIVE) {
            els.newCommentInput.value = "";
            liveWrite(() => liveApi.live.addComment(uiState.task, val), ["comments"], "Comment posted.");
            return;
        }
        uiState.task.comments.push({
            id: `cmt-${Date.now()}`,
            author: "Mostafa R.",
            initials: "MR",
            avatarClass: "avatar-mr",
            timestamp: "Just now",
            text: val,
            replies: []
        });
        els.newCommentInput.value = "";
        appendActivity("Comment added");
        persistTaskState();
        renderComments();
        renderActivityLists();
        showToast("Comment posted (Local Demo).");
    });

    els.attachFromComposerBtn.addEventListener("click", () => {
        switchCollabTab("attachments");
        els.newAttachmentNameInput.focus();
    });

    els.addAttachmentForm.addEventListener("submit", (ev) => {
        ev.preventDefault();
        if (LIVE) {
            const file = els.newAttachmentNameInput.files?.[0];
            if (!file) {
                showToast("Choose a file to upload first.");
                return;
            }
            els.newAttachmentNameInput.value = "";
            liveWrite(() => liveApi.live.upload(uiState.task, file), ["attachments"], `Uploaded "${file.name}".`);
            return;
        }
        const rawName = els.newAttachmentNameInput.value.trim();
        if (!rawName) return;
        const ext = rawName.split(".").pop()?.toUpperCase() || "FILE";
        uiState.task.attachments.push({
            id: `att-${Date.now()}`,
            name: rawName,
            kindBadge: ext.slice(0, 4),
            badgeClass: ext === "FIG" ? "badge-fig" : ext === "ZIP" ? "badge-zip" : "badge-pdf",
            meta: `Local Demo File \u2022 2.1 MB`,
            summary: `Local demo attachment reference "${rawName}" added to TASK-128.`
        });
        els.newAttachmentNameInput.value = "";
        appendActivity(`Attachment uploaded: ${rawName}`);
        persistTaskState();
        renderAttachments();
        renderActivityLists();
        showToast(`Attached "${rawName}" (Local Demo).`);
    });

    // Ahd Time Tracking slot button
    els.openTimerModuleBtn.addEventListener("click", () => {
        showToast("Ahd Time Tracking integration slot: opens Time Tracking module for TASK-128.");
    });

    // Popovers & Demo Reset
    els.workspaceSwitcherBtn?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const willOpen = els.workspacePopover.hidden;
        closePopovers();
        els.workspacePopover.hidden = !willOpen;
        els.workspaceSwitcherBtn?.setAttribute("aria-expanded", String(willOpen));
    });

    document.querySelectorAll("[data-role]").forEach((btn) => {
        btn.addEventListener("click", () => {
            uiState.role = btn.dataset.role;
            document.querySelectorAll("[data-role]").forEach((b) => {
                b.classList.toggle("is-selected", b.dataset.role === uiState.role);
            });
            els.workspacePlanPill.textContent = uiState.role === "editor" ? "Freelancer" : "Read-Only";
            els.workspacePopover?.toggleAttribute("hidden", true);
            renderAll();
            showToast(`Demo policy mode: ${uiState.role === "editor" ? "Editor / Owner" : "Read-Only Observer"}.`);
        });
    });

    els.notificationBtn?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const willOpen = els.notificationPopover.hidden;
        closePopovers();
        els.notificationPopover.hidden = !willOpen;
        els.notificationBtn?.setAttribute("aria-expanded", String(willOpen));
    });

    els.userMenuBtn?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const willOpen = els.userMenuPopover.hidden;
        closePopovers();
        els.userMenuPopover.hidden = !willOpen;
        els.userMenuBtn?.setAttribute("aria-expanded", String(willOpen));
    });

    els.resetTaskDemoBtn?.addEventListener("click", () => {
        closePopovers();
        uiState.task = structuredClone(INITIAL_TASK_STATE);
        uiState.replyingToCommentId = null;
        persistTaskState();
        renderAll();
        showToast("Reset TASK-128 to initial demo state.");
    });

    document.addEventListener("click", (ev) => {
        if (!ev.target.closest(".header-right") && !ev.target.closest(".sidebar-footer")) {
            closePopovers();
        }
    });

    document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") {
            closePopovers();
            els.sidebar?.classList.remove("is-open");
            els.sidebarBackdrop?.classList.remove("is-open");
        }
    });
}

function closePopovers() {
    els.workspacePopover?.toggleAttribute("hidden", true);
    els.workspaceSwitcherBtn?.setAttribute("aria-expanded", "false");
    els.notificationPopover?.toggleAttribute("hidden", true);
    els.notificationBtn?.setAttribute("aria-expanded", "false");
    els.userMenuPopover?.toggleAttribute("hidden", true);
    els.userMenuBtn?.setAttribute("aria-expanded", "false");
}

function renderLiveEmptyState() {
    const main = document.querySelector("main") || document.body;
    const box = document.createElement("div");

    box.setAttribute("role", "alert");
    box.style.cssText = "margin:24px;padding:16px 20px;border:1px solid #e5d5d5;border-radius:12px;background:#fff7f7;color:#7a2e2e";
    box.textContent = LIVE.error ? (LIVE.error.message || "The task could not be loaded.") : "No task selected. Open a task from All Tasks or My Tasks.";
    main.replaceChildren(box);
}

function prepareLiveChrome() {
    document.getElementById("resetTaskDemoBtn")?.setAttribute("hidden", "");
    els.newAttachmentNameInput.type = "file";
    els.newAttachmentNameInput.removeAttribute("placeholder");
    els.infoLabelsSlot.textContent = "No labels";
    uiState.role = "editor";
}

function init() {
    if (LIVE && !LIVE.task) {
        renderLiveEmptyState();
        return;
    }
    if (LIVE) {
        prepareLiveChrome();
    }
    loadTaskState();
    bindEvents();
    renderAll();
    if (LIVE) {
        els.infoLabelsSlot.textContent = "Not supported yet";
    }
}

init();
