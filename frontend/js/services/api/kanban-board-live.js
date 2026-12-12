/* Live data for pages/app/kanban/board.html (js/pages/kanban/board.js). */

import * as data from "./api-task-data.js";
import { createTaskSync } from "./live-task-sync.js";
import { shortKey } from "./tasks-details-live.js";

const AVATARS = ["avatar-as", "avatar-mk", "avatar-mr"];
const COLUMN_BY_STATUS = { Todo: "todo", InProgress: "in_progress", InReview: "in_review", Done: "done" };
const STATUS_BY_COLUMN = { todo: "Todo", in_progress: "InProgress", in_review: "InReview", done: "Done" };

export const toBoardTask = (dto) => {
    const total = dto.checklistTotal ?? 0;
    const done = dto.checklistDone ?? 0;

    return {
        id: dto.id,
        key: shortKey(dto.id),
        projectId: dto.projectId,
        columnId: COLUMN_BY_STATUS[dto.status] ?? "done",
        order: dto.position ?? 0,
        title: dto.title,
        description: "",
        priority: dto.priority,
        assigneeIds: dto.assignees.map((person) => person.id),
        dueDate: dto.dueDate ?? "",
        labels: [],
        trackedSeconds: 0,
        isTimerRunning: false,
        isArchived: Boolean(dto.isArchived),
        checklist: Array.from({ length: total }, (_, index) => ({ id: `ph-${dto.id}-${index}`, text: `Checklist item ${index + 1}`, done: index < done, placeholder: true })),
        detailLoaded: false
    };
};

const emptyLimits = () => ({ todo: 0, in_progress: 0, in_review: 0, done: 0 });

export async function loadWipLimits(projectId) {
    const columns = await data.fetchColumns(projectId).catch(() => []);
    const limits = emptyLimits();

    for (const column of columns) {
        const key = COLUMN_BY_STATUS[column.mappedStatus];

        if (key && column.wipLimit) {
            limits[key] = column.wipLimit;
        }
    }

    return limits;
}

export async function loadBoard() {
    const context = await data.getContext();
    const projects = context.projects.map((project) => ({ id: project.id, name: project.name }));
    const requested = new URLSearchParams(location.search).get("project");
    const active = projects.find((project) => project.id === requested) ?? projects[0] ?? null;
    const dtos = (await data.fetchProjectTasks(projects.map((project) => project.id), { archived: false })).filter((dto) => dto.status !== "Cancelled");
    const wipLimits = active ? await loadWipLimits(active.id) : emptyLimits();

    return {
        userId: context.userId,
        projects,
        members: context.members.map((member, index) => ({ id: member.id, initials: member.initials, name: member.name, avatarClass: AVATARS[index % AVATARS.length] })),
        store: { schemaVersion: 1, activeProjectId: active?.id ?? null, viewMode: "board", wipLimits, tasks: dtos.map(toBoardTask) }
    };
}

export const normalizeBoardTask = (task) => ({
    id: task.id,
    projectId: task.projectId,
    title: task.title,
    description: task.description ?? "",
    priority: task.priority,
    status: STATUS_BY_COLUMN[task.columnId] ?? "Todo",
    dueDate: task.dueDate || "",
    assigneeIds: task.assigneeIds ?? [],
    isArchived: Boolean(task.isArchived),
    checklist: task.detailLoaded ? (task.checklist ?? []).filter((item) => !item.placeholder).map((item) => ({ id: item.id, title: item.text, done: Boolean(item.done) })) : null
});

export function createBoardSync(handlers) {
    return createTaskSync({
        normalize: normalizeBoardTask,
        applyServerId: (task, localId, serverId) => { task.id = serverId; task.key = shortKey(serverId); handlers.onIdChange?.(localId, serverId); },
        applyChecklistId: (task, localId, serverId) => { const item = task.checklist.find((entry) => entry.id === localId); if (item) item.id = serverId; },
        onError: handlers.onError,
        onSynced: handlers.onSynced
    });
}

/** Description, checklist and tracked time are not in the list DTO. Load them before the page edits the task. */
export async function loadDetail(task, sync) {
    if (task.detailLoaded) {
        return task;
    }

    const detail = await data.fetchTask(task.id);

    task.description = detail.description ?? "";
    task.checklist = detail.checklist.slice().sort((a, b) => a.position - b.position).map((item) => ({ id: item.id, text: item.title, done: item.isCompleted }));
    task.trackedSeconds = detail.trackedSeconds ?? 0;
    task.detailLoaded = true;
    sync.adopt(task);

    return task;
}

/** WIP limits live on the board columns. Only the four columns mapped to a status are shown by this page. */
export async function saveWipLimits(projectId, limits) {
    const columns = await data.fetchColumns(projectId);

    for (const column of columns) {
        const key = COLUMN_BY_STATUS[column.mappedStatus];

        if (!key) {
            continue;
        }

        const next = limits[key] > 0 ? limits[key] : null;

        if ((column.wipLimit ?? null) !== next) {
            await data.updateColumn(column.id, next === null ? { clearWipLimit: true } : { wipLimit: next });
        }
    }
}
