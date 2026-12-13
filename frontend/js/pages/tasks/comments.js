/**
 * TaskFlow — page script (09-task-comments).
 */

/**
 * TaskFlow — Task Comments Module (TASK-128)
 * Pure ES6 Module with normalized demo store, safe DOM rendering (textContent),
 * @mention autocomplete, inline edit, threaded replies, and accessible modal confirmation.
 */

import { isApiMode } from "../../api/client.js";

/* API mode: the task, comments and history come from the backend (services/api/tasks-comments-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/tasks-comments-live.js") : null;
const LIVE = liveApi ? ((await liveApi.loadCommentsState().catch((error) => ({ error }))) ?? { error: null }) : null;

if (LIVE && !LIVE.store) {
    const box = document.createElement("div");

    box.setAttribute("role", "alert");
    box.style.cssText = "margin:24px;padding:16px 20px;border:1px solid #e5d5d5;border-radius:12px;background:#fff7f7;color:#7a2e2e";
    box.textContent = LIVE.error?.message || "No task selected. Open a task from All Tasks or My Tasks.";
    (document.querySelector("main") || document.body).replaceChildren(box);
    throw new Error("comments: nothing to show");
}

const STORAGE_KEY = "taskflow.comments.task128.v1";

const CURRENT_USER = {
    id: "user-mr",
    name: "Mostafa R.",
    initials: "MR",
    avatarClass: "avatar-mr",
    role: "Product Lead"
};

const TEAM_MEMBERS = [
    { id: "user-as", name: "Alaa Salem", initials: "AS", avatarClass: "avatar-as", role: "UI/UX Designer" },
    { id: "user-mk", name: "Maya Khan", initials: "MK", avatarClass: "avatar-mk", role: "Frontend Reviewer" },
    { id: "user-rk", name: "Rami Khoury", initials: "RK", avatarClass: "avatar-rk", role: "Visual Designer" },
    CURRENT_USER
];

if (LIVE) {
    Object.assign(CURRENT_USER, LIVE.currentUser);
    TEAM_MEMBERS.splice(0, TEAM_MEMBERS.length, ...LIVE.team);
}

const INITIAL_STORE = {
    taskId: "TASK-128",
    comments: [
        {
            id: "cmt-1",
            taskId: "TASK-128",
            authorId: "user-as",
            body: "I've updated the homepage design based on the feedback from our last review. The hero section, value propositions, and main CTA are now refined. Please take a look and share your thoughts.",
            createdAt: "Nov 20, 2026 at 10:24 AM",
            timestampMs: Date.parse("2026-11-20T10:24:00"),
            updatedAt: null,
            attachments: [],
            replies: []
        },
        {
            id: "cmt-2",
            taskId: "TASK-128",
            authorId: "user-mk",
            body: "The new design looks great! I checked it on tablet and mobile — the layout is responsive and the content stacks nicely. I only have a small suggestion: increase the spacing around the CTA on mobile for better tap area.",
            createdAt: "Nov 20, 2026 at 02:17 PM",
            timestampMs: Date.parse("2026-11-20T14:17:00"),
            updatedAt: null,
            attachments: [],
            replies: []
        },
        {
            id: "cmt-3",
            taskId: "TASK-128",
            authorId: "user-rk",
            body: "I've pushed a revised mockup with the mobile spacing update that Maya mentioned. The CTA now has more breathing room, and the overall layout feels more balanced. Let me know if this version works for final review.",
            createdAt: "Nov 21, 2026 at 11:03 AM",
            timestampMs: Date.parse("2026-11-21T11:03:00"),
            updatedAt: null,
            attachments: [],
            replies: []
        },
        {
            id: "cmt-4",
            taskId: "TASK-128",
            authorId: "user-mr",
            body: "This looks ready for the final review. Can you confirm that all the main sections (hero, features, and footer) are included in the latest mockup before we mark it as complete?",
            createdAt: "Nov 22, 2026 at 09:36 AM",
            timestampMs: Date.parse("2026-11-22T09:36:00"),
            updatedAt: null,
            attachments: [],
            replies: [
                {
                    id: "rep-1",
                    authorId: "user-as",
                    body: "Yes, all sections are included in the latest version, including the updated footer. You can go ahead and move it to Done after your final check.",
                    createdAt: "Nov 22, 2026 at 10:08 AM"
                }
            ]
        }
    ],
    activity: [
        {
            id: "act-5",
            time: "Nov 22, 2026 at 10:08 AM",
            actor: "Alaa Salem",
            action: "replied to your comment"
        },
        {
            id: "act-4",
            time: "Nov 22, 2026 at 09:36 AM",
            actor: "Mostafa R.",
            action: "added a comment"
        },
        {
            id: "act-3",
            time: "Nov 21, 2026 at 11:03 AM",
            actor: "Rami Khoury",
            action: "added a comment"
        },
        {
            id: "act-2",
            time: "Nov 20, 2026 at 02:17 PM",
            actor: "Maya Khan",
            action: "added a comment"
        },
        {
            id: "act-1",
            time: "Nov 20, 2026 at 10:24 AM",
            actor: "Alaa Salem",
            action: "started the discussion"
        }
    ]
};

/* ======================================================================
   STATE & STORAGE HELPERS
   ====================================================================== */
const uiState = {
    store: loadStoreFromStorage(),
    sortOrder: "oldest",
    searchQuery: "",
    editingCommentId: null,
    replyingToCommentId: null,
    pendingDeleteId: null,
    stagedFiles: [],
    mentionQuery: null,
    lastFocusedElement: null
};

function cloneInitialStore() {
    return JSON.parse(JSON.stringify(INITIAL_STORE));
}

function loadStoreFromStorage() {
    if (LIVE) {
        return LIVE.store;
    }
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return cloneInitialStore();
        }

        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.comments) || !Array.isArray(parsed.activity)) {
            return cloneInitialStore();
        }

        return parsed;
    } catch (error) {
        return cloneInitialStore();
    }
}

function persistStore() {
    if (LIVE) {
        return;
    }
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(uiState.store));
    } catch (error) {
        showBanner("Local browser storage is unavailable; changes remain active for this session.", "info");
    }
}

function getMemberById(authorId) {
    return TEAM_MEMBERS.find((member) => member.id === authorId) || {
        id: authorId,
        name: "Team Member",
        initials: "TM",
        avatarClass: "avatar-mk"
    };
}

function formatCurrentTimestamp() {
    const now = new Date();
    const datePart = now.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric"
    });
    const timePart = now.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });

    return `${datePart} at ${timePart}`;
}

/* ======================================================================
   DOM ELEMENT REFERENCES
   ====================================================================== */
const elements = {
    sidebar: document.querySelector("[data-sidebar]"),
    sidebarOverlay: document.querySelector("[data-sidebar-overlay]"),
    mobileMenuBtn: document.querySelector("[data-mobile-menu-btn]"),
    workspaceBtn: document.querySelector("[data-workspace-btn]"),
    workspaceMenu: document.querySelector("[data-workspace-menu]"),
    workspaceName: document.querySelector("[data-workspace-name]"),
    workspaceRole: document.querySelector("[data-workspace-role]"),
    searchInput: document.querySelector("[data-search-input]"),
    searchClearBtn: document.querySelector("[data-search-clear]"),
    notifBtn: document.querySelector("[data-notif-btn]"),
    notifPopover: document.querySelector("[data-notif-popover]"),
    profileBtn: document.querySelector("[data-profile-btn]"),
    profilePopover: document.querySelector("[data-profile-popover]"),
    resetDemoBtn: document.querySelector("[data-reset-demo-btn]"),
    commentCount: document.querySelector("[data-comment-count]"),
    sortSelect: document.querySelector("[data-sort-select]"),
    feedbackBanner: document.querySelector("[data-feedback-banner]"),
    feedbackText: document.querySelector("[data-feedback-text]"),
    feedbackClose: document.querySelector("[data-feedback-close]"),
    commentList: document.querySelector("[data-comment-list]"),
    emptyState: document.querySelector("[data-empty-state]"),
    emptyTitle: document.querySelector("[data-empty-title]"),
    emptyDesc: document.querySelector("[data-empty-desc]"),
    composerForm: document.querySelector("[data-composer-form]"),
    composerShell: document.querySelector("[data-composer-shell]"),
    composerInput: document.querySelector("[data-composer-input]"),
    composerError: document.querySelector("[data-composer-error]"),
    mentionPopover: document.querySelector("[data-mention-popover]"),
    mentionTrigger: document.querySelector("[data-mention-trigger]"),
    attachTrigger: document.querySelector("[data-attach-trigger]"),
    fileInput: document.querySelector("[data-file-input]"),
    stagedFilesBar: document.querySelector("[data-staged-files]"),
    activityList: document.querySelector("[data-activity-list]"),
    confirmModal: document.querySelector("[data-confirm-modal]"),
    modalCancelBtn: document.querySelector("[data-modal-cancel]"),
    modalConfirmBtn: document.querySelector("[data-modal-confirm]")
};

/* ======================================================================
   SAFE SVG ICON FACTORY (NO EMOJIS)
   ====================================================================== */
function createSvgIcon(type) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    if (type === "reply") {
        svg.setAttribute("width", "14");
        svg.setAttribute("height", "14");
        const path1 = document.createElementNS(svgNS, "polyline");
        path1.setAttribute("points", "9 14 4 9 9 4");
        const path2 = document.createElementNS(svgNS, "path");
        path2.setAttribute("d", "M20 20v-7a4 4 0 0 0-4-4H4");
        svg.append(path1, path2);
    } else if (type === "edit") {
        svg.setAttribute("width", "13");
        svg.setAttribute("height", "13");
        const path1 = document.createElementNS(svgNS, "path");
        path1.setAttribute("d", "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7");
        const path2 = document.createElementNS(svgNS, "path");
        path2.setAttribute("d", "M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z");
        svg.append(path1, path2);
    } else if (type === "delete") {
        svg.setAttribute("width", "13");
        svg.setAttribute("height", "13");
        const poly = document.createElementNS(svgNS, "polyline");
        poly.setAttribute("points", "3 6 5 6 21 6");
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2");
        svg.append(poly, path);
    } else if (type === "file") {
        svg.setAttribute("width", "13");
        svg.setAttribute("height", "13");
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z");
        const poly = document.createElementNS(svgNS, "polyline");
        poly.setAttribute("points", "14 2 14 8 20 8");
        svg.append(path, poly);
    }

    return svg;
}

/* ======================================================================
   SAFE TEXT RENDERING WITH @MENTION HIGHLIGHTING
   ====================================================================== */
function appendFormattedBodyText(container, rawText) {
    const mentionPattern = /(@(?:Alaa Salem|Maya Khan|Rami Khoury|Mostafa R\.|[A-Za-z]+))/g;
    const segments = rawText.split(mentionPattern);

    segments.forEach((segment) => {
        if (!segment) {
            return;
        }

        if (segment.startsWith("@")) {
            const chip = document.createElement("span");
            chip.className = "mention-chip";
            chip.textContent = segment;
            container.appendChild(chip);
        } else {
            container.appendChild(document.createTextNode(segment));
        }
    });
}

/* ======================================================================
   FEEDBACK & VALIDATION HELPERS
   ====================================================================== */
function showBanner(message, type = "success") {
    elements.feedbackText.textContent = message;
    elements.feedbackBanner.className = `feedback-banner is-${type}`;
    elements.feedbackBanner.hidden = false;
}

function hideBanner() {
    elements.feedbackBanner.hidden = true;
}

function setComposerError(message) {
    if (!message) {
        elements.composerError.hidden = true;
        elements.composerError.textContent = "";
        elements.composerShell.classList.remove("has-error");
        elements.composerInput.removeAttribute("aria-invalid");
        return;
    }

    elements.composerError.textContent = message;
    elements.composerError.hidden = false;
    elements.composerShell.classList.add("has-error");
    elements.composerInput.setAttribute("aria-invalid", "true");
}

/* ======================================================================
   RENDER DISCUSSION COMMENTS & THREADED REPLIES
   ====================================================================== */
function getFilteredAndSortedComments() {
    const query = uiState.searchQuery.trim().toLowerCase();

    const filtered = uiState.store.comments.filter((comment) => {
        if (!query) {
            return true;
        }

        const author = getMemberById(comment.authorId);
        const matchesMain =
            comment.body.toLowerCase().includes(query) ||
            author.name.toLowerCase().includes(query);

        const matchesReplies = (comment.replies || []).some((reply) => {
            const replyAuthor = getMemberById(reply.authorId);
            return (
                reply.body.toLowerCase().includes(query) ||
                replyAuthor.name.toLowerCase().includes(query)
            );
        });

        return matchesMain || matchesReplies;
    });

    return filtered.sort((a, b) => {
        return uiState.sortOrder === "oldest"
            ? a.timestampMs - b.timestampMs
            : b.timestampMs - a.timestampMs;
    });
}

function renderCommentCard(comment) {
    const author = getMemberById(comment.authorId);
    const isOwner = comment.authorId === CURRENT_USER.id;
    const isEditing = uiState.editingCommentId === comment.id;
    const isReplying = uiState.replyingToCommentId === comment.id;

    const article = document.createElement("article");
    article.className = "comment-item";
    article.dataset.commentId = comment.id;

    const row = document.createElement("div");
    row.className = "comment-row";

    const avatar = document.createElement("span");
    avatar.className = `avatar-circle ${author.avatarClass}`;
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = author.initials;

    const main = document.createElement("div");
    main.className = "comment-main";

    // Meta header bar
    const metaBar = document.createElement("div");
    metaBar.className = "comment-meta-bar";

    const authorLine = document.createElement("div");
    authorLine.className = "comment-author-line";

    const authorName = document.createElement("span");
    authorName.className = "comment-author-name";
    authorName.textContent = author.name;

    const sep = document.createElement("span");
    sep.className = "comment-meta-sep";
    sep.setAttribute("aria-hidden", "true");
    sep.textContent = "|";

    const timestamp = document.createElement("time");
    timestamp.className = "comment-timestamp";
    timestamp.textContent = comment.createdAt;

    authorLine.append(authorName, sep, timestamp);

    if (comment.updatedAt) {
        const editedTag = document.createElement("span");
        editedTag.className = "comment-edited-tag";
        editedTag.textContent = `(edited ${comment.updatedAt})`;
        authorLine.appendChild(editedTag);
    }

    metaBar.appendChild(authorLine);

    // Owner-only Edit & Delete controls (Mostafa R.)
    if (isOwner && !isEditing) {
        const ownerActions = document.createElement("div");
        ownerActions.className = "comment-owner-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "text-action-btn text-action-edit";
        editBtn.setAttribute("aria-label", `Edit comment by ${author.name}`);
        editBtn.append(createSvgIcon("edit"), document.createTextNode("Edit"));
        editBtn.addEventListener("click", () => {
            uiState.editingCommentId = comment.id;
            uiState.replyingToCommentId = null;
            renderAll();
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "text-action-btn text-action-delete";
        deleteBtn.setAttribute("aria-label", `Delete comment by ${author.name}`);
        deleteBtn.append(createSvgIcon("delete"), document.createTextNode("Delete"));
        deleteBtn.addEventListener("click", (event) => {
            openDeleteConfirmation(comment.id, event.currentTarget);
        });

        ownerActions.append(editBtn, deleteBtn);
        metaBar.appendChild(ownerActions);
    }

    main.appendChild(metaBar);

    // Body OR Inline Edit Form
    if (isEditing) {
        const editForm = document.createElement("form");
        editForm.className = "inline-edit-box";
        editForm.noValidate = true;

        const editLabel = document.createElement("label");
        editLabel.className = "sr-only";
        editLabel.setAttribute("for", `edit-input-${comment.id}`);
        editLabel.textContent = "Edit your comment";

        const textarea = document.createElement("textarea");
        textarea.id = `edit-input-${comment.id}`;
        textarea.className = "inline-edit-textarea";
        textarea.value = comment.body;

        const editError = document.createElement("span");
        editError.className = "composer-error-text";
        editError.hidden = true;

        const controls = document.createElement("div");
        controls.className = "inline-edit-controls";

        const saveBtn = document.createElement("button");
        saveBtn.type = "submit";
        saveBtn.className = "btn-xs-primary";
        saveBtn.textContent = "Save Changes";

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "btn-xs-secondary";
        cancelBtn.textContent = "Cancel";
        cancelBtn.addEventListener("click", () => {
            uiState.editingCommentId = null;
            renderAll();
        });

        editForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const trimmed = textarea.value.trim();
            if (!trimmed) {
                editError.textContent = "Comment text cannot be empty.";
                editError.hidden = false;
                textarea.setAttribute("aria-invalid", "true");
                textarea.focus();
                return;
            }

            saveEditedComment(comment.id, trimmed);
        });

        controls.append(saveBtn, cancelBtn);
        editForm.append(editLabel, textarea, editError, controls);
        main.appendChild(editForm);

        queueMicrotask(() => textarea.focus());
    } else {
        const bodyP = document.createElement("p");
        bodyP.className = "comment-body";
        appendFormattedBodyText(bodyP, comment.body);
        main.appendChild(bodyP);

        // Attached demo files if present
        if (comment.attachments && comment.attachments.length > 0) {
            const attachList = document.createElement("div");
            attachList.className = "comment-attachments";

            comment.attachments.forEach((fileName) => {
                const badge = document.createElement("span");
                badge.className = "attachment-badge";
                badge.append(createSvgIcon("file"), document.createTextNode(fileName));
                attachList.appendChild(badge);
            });

            main.appendChild(attachList);
        }

        // Reply trigger button
        const replyBtn = document.createElement("button");
        replyBtn.type = "button";
        replyBtn.className = "reply-trigger-btn";
        replyBtn.append(createSvgIcon("reply"), document.createTextNode("Reply"));
        replyBtn.addEventListener("click", () => {
            uiState.replyingToCommentId =
                uiState.replyingToCommentId === comment.id ? null : comment.id;
            uiState.editingCommentId = null;
            renderAll();
        });

        if (!LIVE) {
            /* The backend stores flat comments: no threaded replies in API mode. */
            main.appendChild(replyBtn);
        }
    }

    // Nested Replies Thread
    if (comment.replies && comment.replies.length > 0) {
        const repliesWrap = document.createElement("div");
        repliesWrap.className = "replies-container";

        comment.replies.forEach((reply) => {
            const replyAuthor = getMemberById(reply.authorId);
            const replyCard = document.createElement("div");
            replyCard.className = "reply-card";

            const replyRow = document.createElement("div");
            replyRow.className = "reply-row";

            const replyAvatar = document.createElement("span");
            replyAvatar.className = `avatar-circle avatar-reply ${replyAuthor.avatarClass}`;
            replyAvatar.setAttribute("aria-hidden", "true");
            replyAvatar.textContent = replyAuthor.initials;

            const replyMain = document.createElement("div");
            replyMain.className = "comment-main";

            const replyMeta = document.createElement("div");
            replyMeta.className = "comment-author-line";

            const replyName = document.createElement("span");
            replyName.className = "comment-author-name";
            replyName.textContent = replyAuthor.name;

            const replySep = document.createElement("span");
            replySep.className = "comment-meta-sep";
            replySep.setAttribute("aria-hidden", "true");
            replySep.textContent = "|";

            const replyTime = document.createElement("time");
            replyTime.className = "comment-timestamp";
            replyTime.textContent = reply.createdAt;

            replyMeta.append(replyName, replySep, replyTime);

            const replyBody = document.createElement("p");
            replyBody.className = "comment-body";
            replyBody.style.marginBottom = "0";
            appendFormattedBodyText(replyBody, reply.body);

            replyMain.append(replyMeta, replyBody);
            replyRow.append(replyAvatar, replyMain);
            replyCard.appendChild(replyRow);
            repliesWrap.appendChild(replyCard);
        });

        main.appendChild(repliesWrap);
    }

    // Inline Reply Composer when user clicks "Reply"
    if (isReplying) {
        const replyForm = document.createElement("form");
        replyForm.className = "inline-reply-form";
        replyForm.noValidate = true;

        const replyLabel = document.createElement("label");
        replyLabel.className = "sr-only";
        replyLabel.setAttribute("for", `reply-input-${comment.id}`);
        replyLabel.textContent = `Reply to ${author.name}`;

        const replyTextarea = document.createElement("textarea");
        replyTextarea.id = `reply-input-${comment.id}`;
        replyTextarea.className = "inline-reply-input";
        replyTextarea.placeholder = `Reply to ${author.name}...`;

        const replyError = document.createElement("span");
        replyError.className = "composer-error-text";
        replyError.hidden = true;

        const replyActions = document.createElement("div");
        replyActions.className = "inline-edit-controls";

        const postReplyBtn = document.createElement("button");
        postReplyBtn.type = "submit";
        postReplyBtn.className = "btn-xs-primary";
        postReplyBtn.textContent = "Post Reply";

        const cancelReplyBtn = document.createElement("button");
        cancelReplyBtn.type = "button";
        cancelReplyBtn.className = "btn-xs-secondary";
        cancelReplyBtn.textContent = "Cancel";
        cancelReplyBtn.addEventListener("click", () => {
            uiState.replyingToCommentId = null;
            renderAll();
        });

        replyForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const text = replyTextarea.value.trim();
            if (!text) {
                replyError.textContent = "Please enter a reply before posting.";
                replyError.hidden = false;
                replyTextarea.setAttribute("aria-invalid", "true");
                replyTextarea.focus();
                return;
            }

            addReplyToComment(comment.id, text);
        });

        replyActions.append(postReplyBtn, cancelReplyBtn);
        replyForm.append(replyLabel, replyTextarea, replyError, replyActions);
        main.appendChild(replyForm);

        queueMicrotask(() => replyTextarea.focus());
    }

    row.append(avatar, main);
    article.appendChild(row);
    return article;
}

function renderCommentsFeed() {
    const visibleComments = getFilteredAndSortedComments();
    elements.commentCount.textContent = String(uiState.store.comments.length);
    elements.commentList.innerHTML = "";

    if (visibleComments.length === 0) {
        elements.emptyState.hidden = false;
        if (uiState.searchQuery.trim()) {
            elements.emptyTitle.textContent = `No comments matching "${uiState.searchQuery.trim()}"`;
            elements.emptyDesc.textContent = "Try clearing the search bar or searching for another teammate or keyword.";
        } else {
            elements.emptyTitle.textContent = "No comments in this discussion yet";
            elements.emptyDesc.textContent = "Start the conversation below to share updates, review notes, or mention teammates on TASK-128.";
        }
        return;
    }

    elements.emptyState.hidden = true;
    visibleComments.forEach((comment) => {
        elements.commentList.appendChild(renderCommentCard(comment));
    });
}

function renderActivityTimeline() {
    elements.activityList.innerHTML = "";

    uiState.store.activity.forEach((entry) => {
        const li = document.createElement("li");
        li.className = "activity-item";

        const node = document.createElement("span");
        node.className = "activity-node";
        node.setAttribute("aria-hidden", "true");

        const timeEl = document.createElement("time");
        timeEl.className = "activity-time";
        timeEl.textContent = entry.time;

        const descEl = document.createElement("span");
        descEl.className = "activity-desc";

        const actorBold = document.createElement("strong");
        actorBold.textContent = entry.actor;

        descEl.append(actorBold, document.createTextNode(` ${entry.action}`));
        li.append(node, timeEl, descEl);
        elements.activityList.appendChild(li);
    });
}

function renderStagedFiles() {
    elements.stagedFilesBar.innerHTML = "";
    if (uiState.stagedFiles.length === 0) {
        elements.stagedFilesBar.hidden = true;
        return;
    }

    elements.stagedFilesBar.hidden = false;
    uiState.stagedFiles.forEach((fileName, index) => {
        const chip = document.createElement("span");
        chip.className = "staged-file-chip";

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "staged-file-remove";
        removeBtn.setAttribute("aria-label", `Remove ${fileName}`);
        removeBtn.textContent = "×";
        removeBtn.addEventListener("click", () => {
            uiState.stagedFiles.splice(index, 1);
            renderStagedFiles();
        });

        chip.append(createSvgIcon("file"), document.createTextNode(fileName), removeBtn);
        elements.stagedFilesBar.appendChild(chip);
    });
}

function renderAll() {
    renderCommentsFeed();
    renderActivityTimeline();
    renderStagedFiles();
}

/* ======================================================================
   CRUD & INTERACTIVE MUTATIONS
   ====================================================================== */
function addActivityEntry(actor, action) {
    uiState.store.activity.unshift({
        id: `act-${Date.now()}`,
        time: formatCurrentTimestamp(),
        actor,
        action
    });
}

/** Runs a live write, then replaces the thread and history with what the server stored. */
async function liveWrite(action, successMessage, successType = "success") {
    try {
        await action();
        Object.assign(uiState.store, await liveApi.reload(uiState.store.taskId));
        renderAll();
        showBanner(successMessage, successType);
    } catch (error) {
        showBanner(error?.message || "The change could not be saved.", "error");
        try {
            Object.assign(uiState.store, await liveApi.reload(uiState.store.taskId));
            renderAll();
        } catch {
            // Keep what is on screen
        }
    }
}

function createComment(bodyText) {
    if (LIVE) {
        liveWrite(() => liveApi.live.add(uiState.store.taskId, bodyText), `Comment posted to ${LIVE.task.key}.`);
        return;
    }
    const newComment = {
        id: `cmt-${Date.now()}`,
        taskId: "TASK-128",
        authorId: CURRENT_USER.id,
        body: bodyText,
        createdAt: formatCurrentTimestamp(),
        timestampMs: Date.now(),
        updatedAt: null,
        attachments: [...uiState.stagedFiles],
        replies: []
    };

    uiState.store.comments.push(newComment);
    addActivityEntry(CURRENT_USER.name, "added a comment");
    uiState.stagedFiles = [];
    persistStore();
    renderAll();
    showBanner("Comment posted to TASK-128 (saved to local demo session).", "success");
}

function saveEditedComment(commentId, updatedBody) {
    const target = uiState.store.comments.find((item) => item.id === commentId);
    if (!target || target.authorId !== CURRENT_USER.id) {
        showBanner("Permission denied: you can only edit your own comments.", "error");
        return;
    }

    if (LIVE) {
        uiState.editingCommentId = null;
        liveWrite(() => liveApi.live.edit(commentId, updatedBody), "Comment updated.");
        return;
    }
    target.body = updatedBody;
    target.updatedAt = formatCurrentTimestamp();
    uiState.editingCommentId = null;
    addActivityEntry(CURRENT_USER.name, "edited a comment");
    persistStore();
    renderAll();
    showBanner("Comment updated.", "success");
}

function addReplyToComment(parentCommentId, replyBody) {
    const parent = uiState.store.comments.find((item) => item.id === parentCommentId);
    if (!parent) {
        return;
    }

    const parentAuthor = getMemberById(parent.authorId);
    parent.replies = parent.replies || [];
    parent.replies.push({
        id: `rep-${Date.now()}`,
        authorId: CURRENT_USER.id,
        body: replyBody,
        createdAt: formatCurrentTimestamp()
    });

    uiState.replyingToCommentId = null;
    addActivityEntry(CURRENT_USER.name, `replied to ${parentAuthor.name}`);
    persistStore();
    renderAll();
    showBanner(`Reply posted to ${parentAuthor.name}.`, "success");
}

function deleteCommentById(commentId) {
    const index = uiState.store.comments.findIndex((item) => item.id === commentId);
    if (index === -1) {
        return;
    }

    const target = uiState.store.comments[index];
    if (target.authorId !== CURRENT_USER.id) {
        showBanner("Permission denied: only the comment author can delete this comment.", "error");
        return;
    }

    if (LIVE) {
        liveWrite(() => liveApi.live.remove(commentId), "Comment deleted from discussion.", "info");
        return;
    }
    uiState.store.comments.splice(index, 1);
    addActivityEntry(CURRENT_USER.name, "deleted a comment");
    persistStore();
    renderAll();
    showBanner("Comment deleted from discussion.", "info");
}

/* ======================================================================
   @MENTION AUTOCOMPLETE LOGIC
   ====================================================================== */
function openMentionPopover(filterText = "") {
    const query = filterText.toLowerCase();
    const matches = TEAM_MEMBERS.filter((member) =>
        member.name.toLowerCase().includes(query)
    );

    elements.mentionPopover.innerHTML = "";
    if (matches.length === 0) {
        elements.mentionPopover.hidden = true;
        return;
    }

    matches.forEach((member) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mention-option";
        btn.setAttribute("role", "option");

        const avatar = document.createElement("span");
        avatar.className = `avatar-circle avatar-sm ${member.avatarClass}`;
        avatar.setAttribute("aria-hidden", "true");
        avatar.textContent = member.initials;

        const textWrap = document.createElement("span");
        textWrap.style.display = "flex";
        textWrap.style.flexDirection = "column";

        const nameEl = document.createElement("strong");
        nameEl.style.fontSize = "12.5px";
        nameEl.textContent = member.name;

        const roleEl = document.createElement("span");
        roleEl.style.fontSize = "11px";
        roleEl.style.color = "var(--color-slate)";
        roleEl.textContent = member.role;

        textWrap.append(nameEl, roleEl);
        btn.append(avatar, textWrap);

        btn.addEventListener("click", () => {
            insertMentionToken(member.name);
        });

        elements.mentionPopover.appendChild(btn);
    });

    elements.mentionPopover.hidden = false;
}

function insertMentionToken(memberName) {
    const currentVal = elements.composerInput.value;
    const atIndex = currentVal.lastIndexOf("@");

    if (atIndex !== -1) {
        const prefix = currentVal.slice(0, atIndex);
        elements.composerInput.value = `${prefix}@${memberName} `;
    } else {
        const spacer = currentVal && !currentVal.endsWith(" ") ? " " : "";
        elements.composerInput.value = `${currentVal}${spacer}@${memberName} `;
    }

    elements.mentionPopover.hidden = true;
    setComposerError("");
    elements.composerInput.focus();
}

/* ======================================================================
   CUSTOM ACCESSIBLE CONFIRMATION MODAL
   ====================================================================== */
function openDeleteConfirmation(commentId, triggerEl) {
    uiState.pendingDeleteId = commentId;
    uiState.lastFocusedElement = triggerEl || document.activeElement;
    elements.confirmModal.hidden = false;
    elements.modalCancelBtn.focus();
}

function closeDeleteConfirmation() {
    uiState.pendingDeleteId = null;
    elements.confirmModal.hidden = true;
    if (uiState.lastFocusedElement && typeof uiState.lastFocusedElement.focus === "function") {
        uiState.lastFocusedElement.focus();
    }
}

/* ======================================================================
   EVENT LISTENERS & INITIALIZATION
   ====================================================================== */
function bindEvents() {
    // Composer Submit
    elements.composerForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const value = elements.composerInput.value.trim();

        if (!value) {
            setComposerError("Please write a comment before posting.");
            elements.composerInput.focus();
            return;
        }

        if (value.length > 1000) {
            setComposerError("Comment must be 1,000 characters or fewer.");
            elements.composerInput.focus();
            return;
        }

        setComposerError("");
        elements.composerInput.value = "";
        elements.mentionPopover.hidden = true;
        createComment(value);
    });

    // Live @mention detection while typing
    elements.composerInput.addEventListener("input", () => {
        if (!elements.composerError.hidden) {
            setComposerError("");
        }

        const val = elements.composerInput.value;
        const match = val.match(/(?:^|\s)@([A-Za-z.\s]{0,20})$/);
        if (match) {
            openMentionPopover(match[1]);
        } else {
            elements.mentionPopover.hidden = true;
        }
    });

    // @Mention toolbar button
    elements.mentionTrigger.addEventListener("click", () => {
        const val = elements.composerInput.value;
        if (!val.endsWith("@")) {
            const spacer = val && !val.endsWith(" ") ? " " : "";
            elements.composerInput.value = `${val}${spacer}@`;
        }
        openMentionPopover("");
        elements.composerInput.focus();
    });

    // Attach File toolbar button
    elements.attachTrigger.addEventListener("click", () => {
        elements.fileInput.click();
    });

    elements.fileInput.addEventListener("change", () => {
        const files = Array.from(elements.fileInput.files || []);
        files.forEach((file) => {
            if (!uiState.stagedFiles.includes(file.name)) {
                uiState.stagedFiles.push(file.name);
            }
        });
        elements.fileInput.value = "";
        renderStagedFiles();
        elements.composerInput.focus();
    });

    // Sort dropdown
    elements.sortSelect.addEventListener("change", () => {
        uiState.sortOrder = elements.sortSelect.value;
        renderCommentsFeed();
    });

    // Topbar live search
    elements.searchInput?.addEventListener("input", () => {
        uiState.searchQuery = elements.searchInput.value;
        if (elements.searchClearBtn) { elements.searchClearBtn.hidden = uiState.searchQuery.length === 0; }
        renderCommentsFeed();
    });

    elements.searchClearBtn?.addEventListener("click", () => {
        uiState.searchQuery = "";
        if (elements.searchInput) { elements.searchInput.value = ""; }
        if (elements.searchClearBtn) { elements.searchClearBtn.hidden = true; }
        renderCommentsFeed();
        elements.searchInput.focus();
    });

    // Filter by clicking assignee chips in Task Information card
    document.querySelectorAll("[data-filter-member]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const memberName = btn.getAttribute("data-filter-member");
            if (uiState.searchQuery === memberName) {
                uiState.searchQuery = "";
                if (elements.searchInput) { elements.searchInput.value = ""; }
                if (elements.searchClearBtn) { elements.searchClearBtn.hidden = true; }
                hideBanner();
            } else {
                uiState.searchQuery = memberName;
                if (elements.searchInput) { elements.searchInput.value = memberName; }
                if (elements.searchClearBtn) { elements.searchClearBtn.hidden = false; }
                showBanner(`Showing discussion activity involving ${memberName}.`, "info");
            }
            renderCommentsFeed();
        });
    });

    // Dismiss feedback banner
    elements.feedbackClose.addEventListener("click", hideBanner);

    // Delete confirmation modal handlers
    elements.modalCancelBtn.addEventListener("click", closeDeleteConfirmation);
    elements.modalConfirmBtn.addEventListener("click", () => {
        const idToDelete = uiState.pendingDeleteId;
        closeDeleteConfirmation();
        if (idToDelete) {
            deleteCommentById(idToDelete);
        }
    });

    elements.confirmModal.addEventListener("click", (event) => {
        if (event.target === elements.confirmModal) {
            closeDeleteConfirmation();
        }
    });

    // Topbar popovers & workspace switcher
    elements.notifBtn?.addEventListener("click", (event) => {
        event.stopPropagation();
        const willOpen = elements.notifPopover.hidden;
        elements.notifPopover.hidden = !willOpen;
        elements.profilePopover.hidden = true;
        elements.notifBtn.setAttribute("aria-expanded", String(willOpen));
    });

    elements.profileBtn?.addEventListener("click", (event) => {
        event.stopPropagation();
        const willOpen = elements.profilePopover.hidden;
        elements.profilePopover.hidden = !willOpen;
        elements.notifPopover.hidden = true;
        elements.profileBtn.setAttribute("aria-expanded", String(willOpen));
    });

    elements.workspaceBtn?.addEventListener("click", (event) => {
        event.stopPropagation();
        const willOpen = elements.workspaceMenu.hidden;
        elements.workspaceMenu.hidden = !willOpen;
        elements.workspaceBtn.setAttribute("aria-expanded", String(willOpen));
    });

    document.querySelectorAll("[data-workspace-choice]").forEach((optionBtn) => {
        optionBtn.addEventListener("click", () => {
            const [name, role] = optionBtn.getAttribute("data-workspace-choice").split("|");
            elements.workspaceName.textContent = name;
            elements.workspaceRole.textContent = role;
            document.querySelectorAll("[data-workspace-choice]").forEach((el) =>
                el.classList.remove("is-selected")
            );
            optionBtn.classList.add("is-selected");
            elements.workspaceMenu.hidden = true;
            showBanner(`Switched demo workspace context to ${name} (${role}).`, "info");
        });
    });

    // Reset demo state button
    elements.resetDemoBtn?.addEventListener("click", () => {
        uiState.store = cloneInitialStore();
        uiState.editingCommentId = null;
        uiState.replyingToCommentId = null;
        uiState.stagedFiles = [];
        uiState.searchQuery = "";
        if (elements.searchInput) { elements.searchInput.value = ""; }
        if (elements.searchClearBtn) { elements.searchClearBtn.hidden = true; }
        elements.profilePopover.hidden = true;
        persistStore();
        renderAll();
        showBanner("Restored original TASK-128 demo discussion thread.", "info");
    });

    // Sidebar & Breadcrumb navigation feedback
    document.querySelectorAll("[data-nav-route]").forEach((navBtn) => {
        navBtn.addEventListener("click", (event) => {
            if (LIVE && navBtn.dataset.liveHref) {
                return;
            }
            event.preventDefault();
            const route = navBtn.getAttribute("data-nav-route");
            if (route === "Tasks") {
                hideBanner();
                return;
            }
            showBanner(`Demo navigation: "${route}" module route is linked in the TaskFlow shell.`, "info");
        });
    });

    document.querySelectorAll("[data-breadcrumb]").forEach((link) => {
        link.addEventListener("click", (event) => {
            if (LIVE && link.dataset.liveHref) {
                return;
            }
            event.preventDefault();
            const target = link.getAttribute("data-breadcrumb");
            showBanner(`Demo navigation: returning to ${target} view.`, "info");
        });
    });

    // Mobile sidebar toggle
    elements.mobileMenuBtn?.addEventListener("click", () => {
        elements.sidebar.classList.add("is-open");
        elements.sidebarOverlay.hidden = false;
    });

    elements.sidebarOverlay.addEventListener("click", () => {
        elements.sidebar.classList.remove("is-open");
        elements.sidebarOverlay.hidden = true;
    });

    // Global click outside & Escape key handling
    document.addEventListener("click", (event) => {
        if (!event.target.closest(".popover-anchor")) {
            elements.notifPopover?.toggleAttribute("hidden", true);
            elements.profilePopover?.toggleAttribute("hidden", true);
            elements.notifBtn?.setAttribute("aria-expanded", "false");
            elements.profileBtn?.setAttribute("aria-expanded", "false");
        }
        if (!event.target.closest(".sidebar-bottom")) {
            elements.workspaceMenu?.toggleAttribute("hidden", true);
            elements.workspaceBtn?.setAttribute("aria-expanded", "false");
        }
        if (!event.target.closest(".composer-input-shell")) {
            elements.mentionPopover?.toggleAttribute("hidden", true);
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            if (!elements.confirmModal.hidden) {
                closeDeleteConfirmation();
            }
            elements.mentionPopover?.toggleAttribute("hidden", true);
            elements.notifPopover?.toggleAttribute("hidden", true);
            elements.profilePopover?.toggleAttribute("hidden", true);
            elements.workspaceMenu?.toggleAttribute("hidden", true);
            elements.sidebar?.classList.remove("is-open");
            elements.sidebarOverlay?.toggleAttribute("hidden", true);
        }
    });
}

function prepareLiveChrome() {
    liveApi.paintTaskStrip(LIVE.task);
    elements.resetDemoBtn?.closest("li, div, button")?.setAttribute("hidden", "");
    if (elements.resetDemoBtn) { elements.resetDemoBtn.hidden = true; }
    /* Files cannot be attached to a comment in the API; attach them to the task instead. */
    if (elements.attachTrigger) { elements.attachTrigger.hidden = true; }
    if (LIVE.workspace) {
        if (elements.workspaceName) { elements.workspaceName.textContent = LIVE.workspace.name; }
        if (elements.workspaceRole) { elements.workspaceRole.textContent = LIVE.workspace.type; }
    }
    document.querySelectorAll("[data-workspace-choice]").forEach((choice) => choice.remove());

    const routes = { Overview: "../dashboard/index.html", Projects: "../projects/index.html", Tasks: "index.html", "TASK-128 Details": `details.html?task=${encodeURIComponent(LIVE.task.id)}` };

    document.querySelectorAll("[data-nav-route], [data-breadcrumb]").forEach((link) => {
        const key = link.getAttribute("data-nav-route") ?? link.getAttribute("data-breadcrumb");
        const target = key === "Restaurant Website" || link.textContent.trim() === LIVE.task.projectName ? `../projects/overview.html?project=${encodeURIComponent(LIVE.task.projectId)}` : routes[key];

        if (target) {
            link.setAttribute("href", target);
            link.dataset.liveHref = target;
        }
    });
}

if (LIVE) {
    prepareLiveChrome();
}

// Initialize application
bindEvents();
renderAll();
