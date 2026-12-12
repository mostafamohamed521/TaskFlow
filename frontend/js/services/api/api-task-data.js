/* ========================================
   LIVE TASK DATA (shared by the task, Kanban and planning pages)
   Thin helpers over the SDK. Each page keeps its own view model and maps
   these API shapes into it, so nothing here knows about a page.
======================================== */

import { call } from "../../api/client.js";
import { getSession } from "../auth-service.js";
import { initials } from "./api-ahmed-data.js";

export const STATUS_UI = { Todo: "To Do", InProgress: "In Progress", InReview: "In Review", Done: "Done", Cancelled: "Cancelled" };
export const STATUS_API = Object.fromEntries(Object.entries(STATUS_UI).map(([api, ui]) => [ui, api]));

/** "To Do" / "in_progress" / "InProgress" ... -> "Todo" | "InProgress" ... */
export function toApiStatus(value) {
    const text = String(value ?? "").trim();

    if (STATUS_UI[text]) {
        return text;
    }

    const key = text.toLowerCase().replace(/[\s_-]+/g, "");
    const match = { todo: "Todo", inprogress: "InProgress", inreview: "InReview", review: "InReview", done: "Done", completed: "Done", cancelled: "Cancelled", canceled: "Cancelled" }[key];

    return match ?? "Todo";
}

export function toApiPriority(value) {
    const key = String(value ?? "").toLowerCase();

    return { low: "Low", medium: "Medium", high: "High", urgent: "Urgent", critical: "Urgent" }[key] ?? "Medium";
}

async function allPages(fetchPage) {
    const items = [];

    for (let page = 1; page <= 30; page += 1) {
        const result = await fetchPage({ page, pageSize: 100 });

        items.push(...result.items);

        if (items.length >= result.totalCount || result.items.length === 0) {
            break;
        }
    }

    return items;
}

let contextPromise = null;

/** Active workspace, its projects and members. Cached for the page's life. */
export function getContext(force = false) {
    if (!contextPromise || force) {
        contextPromise = (async () => {
            const session = getSession();
            const workspaces = await allPages((paging) => call((api) => api.workspaces.list({ ...paging, archived: false })));
            const workspace = workspaces.find((item) => item.id === session?.workspaceId) ?? workspaces[0] ?? null;

            if (!workspace) {
                return { workspace: null, userId: session?.userId ?? null, projects: [], members: [], workspaces };
            }

            const [projects, members] = await Promise.all([
                allPages((paging) => call((api) => api.projects.list(workspace.id, { ...paging, archived: false }))),
                allPages((paging) => call((api) => api.workspaces.members(workspace.id, paging)))
            ]);

            return {
                workspace,
                workspaces,
                userId: session?.userId ?? null,
                projects: projects.map((project) => ({ id: project.id, name: project.name, status: project.status })),
                members: members.map((member) => ({ id: member.userId, name: member.fullName, email: member.email, role: member.role, initials: initials(member.fullName) }))
            };
        })();
    }

    return contextPromise;
}

export const refUi = (ref) => ({ id: ref.id, name: ref.fullName, initials: initials(ref.fullName) });

/** Every task of the given projects (list DTOs). */
export async function fetchProjectTasks(projectIds, { archived = false } = {}) {
    const lists = await Promise.all(projectIds.map((projectId) => allPages((paging) => call((api) => api.tasks.list(projectId, { ...paging, archived }))).catch(() => [])));

    return lists.flat();
}

export const fetchMyTasks = (query = {}) => allPages((paging) => call((api) => api.tasks.mine({ ...paging, ...query })));
export const fetchTask = (id) => call((api) => api.tasks.get(id));

/* ---------------- writes ---------------- */

export async function createTask(projectId, { title, description, priority, status, startDate, dueDate, estimateMinutes, assigneeIds, checklist }) {
    const created = await call((api) => api.tasks.create(projectId, {
        title,
        description: description || null,
        priority: toApiPriority(priority),
        status: toApiStatus(status),
        startDate: startDate || null,
        dueDate: dueDate || null,
        estimateMinutes: estimateMinutes ?? null,
        assigneeIds: assigneeIds ?? []
    }));

    for (const [index, itemTitle] of (checklist ?? []).entries()) {
        await call((api) => api.tasks.addChecklistItem(created.id, itemTitle, index));
    }

    return created;
}

/** PATCH with the task's current row version (fetched here so callers do not have to keep it). */
export async function updateTask(id, fields) {
    const current = await fetchTask(id);
    const body = { rowVersion: current.rowVersion };

    for (const key of ["title", "description", "priority", "estimateMinutes"]) {
        if (fields[key] !== undefined) {
            body[key] = key === "priority" ? toApiPriority(fields[key]) : fields[key];
        }
    }

    if ("startDate" in fields) {
        body.startDate = fields.startDate || undefined;
        body.clearStartDate = !fields.startDate;
    }

    if ("dueDate" in fields) {
        body.dueDate = fields.dueDate || undefined;
        body.clearDueDate = !fields.dueDate;
    }

    const updated = await call((api) => api.tasks.update(id, body));

    if (fields.status !== undefined && toApiStatus(fields.status) !== updated.status) {
        return setTaskStatus(id, fields.status);
    }

    return updated;
}

export async function setTaskStatus(id, status) {
    const current = await fetchTask(id);

    return call((api) => api.tasks.setStatus(id, toApiStatus(status), current.rowVersion));
}

/** Makes the task's assignees equal `userIds` (adds and removes only what differs). */
export async function setAssignees(taskId, userIds) {
    const current = await fetchTask(taskId);
    const have = current.assignees.map((person) => person.id);

    for (const userId of userIds.filter((id) => !have.includes(id))) {
        await call((api) => api.tasks.addAssignee(taskId, userId));
    }

    for (const userId of have.filter((id) => !userIds.includes(id))) {
        await call((api) => api.tasks.removeAssignee(taskId, userId));
    }
}

export const archiveTask = (id) => call((api) => api.tasks.archive(id));
export const restoreTask = (id) => call((api) => api.tasks.restore(id));
export const deleteTask = (id) => call((api) => api.tasks.remove(id));

export const addChecklistItem = (taskId, title, position) => call((api) => api.tasks.addChecklistItem(taskId, title, position));
export const setChecklistItem = (taskId, itemId, fields) => call((api) => api.tasks.updateChecklistItem(taskId, itemId, fields));
export const deleteChecklistItem = (taskId, itemId) => call((api) => api.tasks.deleteChecklistItem(taskId, itemId));
export const reorderChecklist = (taskId, itemIds) => call((api) => api.tasks.reorderChecklist(taskId, itemIds));

export const fetchComments = (taskId) => allPages((paging) => call((api) => api.tasks.comments(taskId, paging)));
export const addComment = (taskId, body) => call((api) => api.tasks.addComment(taskId, body));
export const editComment = (commentId, body) => call((api) => api.tasks.editComment(commentId, body));
export const deleteComment = (commentId) => call((api) => api.tasks.deleteComment(commentId));

export const fetchAttachments = (taskId) => call((api) => api.tasks.attachments(taskId));
export const uploadAttachment = (taskId, file) => call((api) => api.tasks.uploadAttachment(taskId, file));
export const downloadAttachment = (attachmentId) => call((api) => api.tasks.downloadAttachment(attachmentId));
export const deleteAttachment = (attachmentId) => call((api) => api.tasks.deleteAttachment(attachmentId));

export const fetchTaskActivity = (taskId) => allPages((paging) => call((api) => api.tasks.activity(taskId, paging)));

/* Kanban */
export const fetchBoard = (projectId, query) => call((api) => api.kanban.board(projectId, query));
export const fetchColumns = (projectId) => call((api) => api.kanban.columns(projectId));
export const createColumn = (projectId, body) => call((api) => api.kanban.createColumn(projectId, body));
export const updateColumn = (columnId, body) => call((api) => api.kanban.updateColumn(columnId, body));
export const deleteColumn = (columnId, moveTasksTo) => call((api) => api.kanban.deleteColumn(columnId, moveTasksTo));
export const reorderBoard = (projectId, body) => call((api) => api.kanban.reorder(projectId, body));

/** The selected project: ?project= in the address, else the first one. */
export function pickProject(context, requested = new URLSearchParams(location.search).get("project")) {
    return context.projects.find((project) => project.id === requested) ?? context.projects[0] ?? null;
}
