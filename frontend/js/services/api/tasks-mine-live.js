/* Live data for pages/app/tasks/my-tasks.html (js/pages/tasks/my-tasks.js). */

import * as data from "./api-task-data.js";
import { createTaskSync } from "./live-task-sync.js";

const PAGE_STATUS = { Todo: "To Do", InProgress: "In Progress", InReview: "In Review", Done: "Completed", Cancelled: "Completed" };

export const toMineTask = (dto) => ({
    id: dto.id,
    projectId: dto.projectId,
    title: dto.title,
    description: "",
    status: PAGE_STATUS[dto.status] ?? "To Do",
    priority: dto.priority,
    assigneeIds: dto.assignees.map((person) => person.id),
    dueDate: dto.dueDate ?? "",
    isArchived: Boolean(dto.isArchived),
    descriptionLoaded: false
});

export async function loadMyTasksData() {
    const context = await data.getContext();
    const mine = await data.fetchMyTasks({ includeCompleted: true, workspaceId: context.workspace?.id });

    return {
        userId: context.userId,
        projects: context.projects.map((project) => ({ id: project.id, name: project.name })),
        tasks: mine.filter((dto) => dto.status !== "Cancelled").map(toMineTask)
    };
}

/** The list DTO has no description. Load it before the page edits a task, otherwise saving would blank it. */
export async function loadDescription(task, sync) {
    if (task.descriptionLoaded !== false) {
        return task;
    }

    const detail = await data.fetchTask(task.id);

    task.description = detail.description ?? "";
    task.descriptionLoaded = true;
    sync.adopt(task);

    return task;
}

export function createMineSync({ onError }) {
    return createTaskSync({
        normalize: (task) => ({
            id: task.id,
            projectId: task.projectId,
            title: task.title,
            description: task.description ?? "",
            priority: task.priority ?? "Medium",
            status: task.status,
            dueDate: task.dueDate || "",
            assigneeIds: task.assigneeIds ?? [],
            isArchived: Boolean(task.isArchived),
            checklist: null
        }),
        applyServerId: (task, localId, serverId) => { task.id = serverId; task.descriptionLoaded = true; },
        onError
    });
}
