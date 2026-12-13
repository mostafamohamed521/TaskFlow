/* Live data for pages/app/tasks/index.html (js/pages/tasks/index.js). */

import * as data from "./api-task-data.js";
import { createTaskSync } from "./live-task-sync.js";
import { timeAgo } from "./api-ahmed-data.js";

const COLORS = [["#E6F4EC", "#123B31"], ["#F5EFE6", "#1F2937"], ["#E6F4EC", "#0D2C26"], ["#F5EFE6", "#C96F4A"], ["#E6F4EC", "#4CAF7B"], ["#F5EFE6", "#64748B"]];

/** List DTO -> the page's task. Description, checklist items and comments arrive when the task is opened. */
export function toTask(dto) {
    const total = dto.checklistTotal ?? 0;
    const done = dto.checklistDone ?? 0;

    return {
        id: dto.id,
        title: dto.title,
        description: "",
        projectId: dto.projectId,
        status: data.STATUS_UI[dto.status] ?? "To Do",
        priority: dto.priority,
        assigneeIds: dto.assignees.map((person) => person.id),
        dueDate: dto.dueDate ?? "",
        subtasks: Array.from({ length: total }, (_, index) => ({ id: `ph-${dto.id}-${index}`, title: `Checklist item ${index + 1}`, done: index < done, placeholder: true })),
        trackedMinutes: 0,
        comments: [],
        commentCount: dto.commentCount ?? 0,
        createdAt: dto.createdAt,
        updatedAt: dto.updatedAt,
        isArchived: Boolean(dto.isArchived),
        detailLoaded: false
    };
}

export async function loadTasksIndexData() {
    const context = await data.getContext();
    const projects = context.projects.map((project) => ({ id: project.id, name: project.name }));
    const members = context.members.map((member, index) => ({ id: member.id, initials: member.initials, name: member.name, bg: COLORS[index % COLORS.length][0], color: COLORS[index % COLORS.length][1] }));
    const ids = projects.map((project) => project.id);
    const [active, archived] = await Promise.all([data.fetchProjectTasks(ids, { archived: false }), data.fetchProjectTasks(ids, { archived: true })]);

    return {
        userId: context.userId,
        workspaces: context.workspace ? [{ id: context.workspace.id, name: context.workspace.name, role: context.workspace.myRole }] : [],
        projects,
        members,
        tasks: [...active, ...archived].map(toTask)
    };
}

/** The page's own fields -> what the sync engine compares. */
export const normalizeTask = (task) => ({
    id: task.id,
    projectId: task.projectId,
    title: task.title,
    description: task.description ?? "",
    priority: task.priority,
    status: task.status,
    dueDate: task.dueDate || "",
    assigneeIds: task.assigneeIds ?? [],
    isArchived: Boolean(task.isArchived),
    checklist: task.detailLoaded || !task.id.toString().match(/^[0-9a-f-]{36}$/i)
        ? (task.subtasks ?? []).filter((item) => !item.placeholder).map((item) => ({ id: item.id, title: item.title, done: Boolean(item.done) }))
        : null
});

/** Loads description, checklist and comments of one task into the page's object. */
export async function loadTaskDetail(task, sync) {
    if (task.detailLoaded) {
        return task;
    }

    const [detail, comments] = await Promise.all([data.fetchTask(task.id), data.fetchComments(task.id)]);

    task.description = detail.description ?? "";
    task.subtasks = detail.checklist.map((item) => ({ id: item.id, title: item.title, done: item.isCompleted }));
    task.comments = comments.map(toComment);
    task.trackedMinutes = Math.round((detail.trackedSeconds ?? 0) / 60);
    task.detailLoaded = true;
    sync.adopt(task);

    return task;
}

export const toComment = (comment) => ({ id: comment.id, author: comment.author.fullName, time: timeAgo(comment.createdAt), text: comment.body });

export function createIndexSync(handlers) {
    return createTaskSync({
        normalize: normalizeTask,
        applyServerId: (task, localId, serverId) => { task.id = serverId; handlers.onIdChange?.(localId, serverId); },
        applyChecklistId: (task, localId, serverId) => { const item = task.subtasks.find((entry) => entry.id === localId); if (item) item.id = serverId; },
        onError: handlers.onError,
        onSynced: handlers.onSynced
    });
}
export { addComment } from "./api-task-data.js";
