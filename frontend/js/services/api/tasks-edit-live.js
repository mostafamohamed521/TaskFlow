/* Live data for pages/app/tasks/edit.html (js/pages/tasks/edit.js). */

import * as data from "./api-task-data.js";
import { call } from "../../api/client.js";
import { initials } from "./api-ahmed-data.js";
import { resolveTaskId } from "./tasks-checklists-live.js";
import { shortKey } from "./tasks-details-live.js";
import { parseEstimateMinutes } from "./tasks-create-live.js";

const UI_STATUS = { Todo: "To Do", InProgress: "In Progress", InReview: "In Review", Done: "Done", Cancelled: "Cancelled" };
const TONES = ["sage", "peach", "slate"];

const stamp = (iso) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export function toEditTask(dto) {
    return {
        id: dto.id,
        key: shortKey(dto.id),
        rowVersion: dto.rowVersion,
        projectId: dto.projectId,
        title: dto.title,
        description: dto.description ?? "",
        status: UI_STATUS[dto.status] ?? "To Do",
        columnId: dto.columnId,
        priority: dto.priority,
        assigneeIds: dto.assignees.map((person) => person.id),
        startDate: dto.startDate ?? "",
        dueDate: dto.dueDate ?? "",
        labels: [],
        estimatedMinutes: dto.estimateMinutes ?? 0,
        checklist: dto.checklist.slice().sort((a, b) => a.position - b.position).map((item) => ({ id: item.id, text: item.title, completed: item.isCompleted })),
        createdAt: dto.createdAt,
        updatedAt: dto.updatedAt,
        isArchived: dto.isArchived,
        archivedAt: dto.archivedAt
    };
}

const toActivity = (dto) => ({ id: dto.id, title: dto.summary.charAt(0).toUpperCase() + dto.summary.slice(1), actor: dto.actor?.fullName ?? "System", timestampLabel: stamp(dto.createdAt) });

export async function loadEditState() {
    const context = await data.getContext();
    const taskId = await resolveTaskId();

    if (!taskId) {
        return null;
    }

    const [dto, activity] = await Promise.all([data.fetchTask(taskId), data.fetchTaskActivity(taskId)]);
    const projectMembers = await call((api) => api.projects.members(dto.projectId)).catch(() => []);
    const me = context.members.find((member) => member.id === context.userId);
    const people = new Map(projectMembers.map((member) => [member.userId, member.fullName]));

    dto.assignees.forEach((person) => people.set(person.id, person.fullName));

    return {
        schemaVersion: 1,
        currentUser: { id: context.userId, name: me?.name ?? "Me", initials: me?.initials ?? "ME", role: "Editor" },
        workspaces: [{ id: context.workspace.id, name: context.workspace.name, badge: context.workspace.type }],
        activeWorkspaceId: context.workspace.id,
        projects: [{ id: dto.projectId, name: dto.projectName }],
        members: Object.fromEntries([...people].map(([id, name], index) => [id, { id, name, initials: initials(name), tone: TONES[index % TONES.length] }])),
        tasksById: { [dto.id]: toEditTask(dto) },
        activityByTaskId: { [dto.id]: activity.map(toActivity) },
        activeTaskId: dto.id
    };
}

/** Sends the checklist edits made in the form: added items, removed items, ticked/renamed items, order. */
async function syncChecklist(taskId, before, after) {
    const known = new Map(before.map((item) => [item.id, item]));
    const kept = new Set(after.map((item) => item.id));

    for (const item of before) {
        if (!kept.has(item.id)) {
            await data.deleteChecklistItem(taskId, item.id);
        }
    }

    const finalIds = [];

    for (const [index, item] of after.entries()) {
        const old = known.get(item.id);

        if (!old) {
            const created = await data.addChecklistItem(taskId, item.text, index);

            if (item.completed) {
                await data.setChecklistItem(taskId, created.id, { isCompleted: true });
            }

            finalIds.push(created.id);
            continue;
        }

        const changes = {};

        if (old.text !== item.text) changes.title = item.text;
        if (old.completed !== item.completed) changes.isCompleted = item.completed;
        if (Object.keys(changes).length) await data.setChecklistItem(taskId, item.id, changes);

        finalIds.push(item.id);
    }

    const keptBefore = before.filter((item) => kept.has(item.id)).map((item) => item.id);

    if (finalIds.length > 1 && (finalIds.length !== keptBefore.length || finalIds.some((id, index) => id !== keptBefore[index]))) {
        await data.reorderChecklist(taskId, finalIds);
    }
}

export async function saveTask(draft, initial) {
    const minutes = Number(draft.estimatedMinutes);

    await data.updateTask(draft.id, {
        title: draft.title.trim(),
        description: draft.description,
        priority: draft.priority,
        status: draft.status,
        startDate: draft.startDate,
        dueDate: draft.dueDate,
        estimateMinutes: Number.isFinite(minutes) ? minutes : 0
    });
    await data.setAssignees(draft.id, draft.assigneeIds);
    await syncChecklist(draft.id, initial.checklist, draft.checklist);

    return reloadTask(draft.id);
}

export async function reloadTask(taskId) {
    const [dto, activity] = await Promise.all([data.fetchTask(taskId), data.fetchTaskActivity(taskId)]);

    return { task: toEditTask(dto), activity: activity.map(toActivity) };
}

export async function setArchived(taskId, archived) {
    await (archived ? data.archiveTask(taskId) : data.restoreTask(taskId));

    return reloadTask(taskId);
}

export { parseEstimateMinutes };
