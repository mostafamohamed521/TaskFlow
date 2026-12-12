/* Live data for pages/app/tasks/checklists.html (js/pages/tasks/checklists.js). */

import * as data from "./api-task-data.js";
import { call } from "../../api/client.js";
import { initials } from "./api-ahmed-data.js";

const UI_STATUS = { Todo: "To Do", InProgress: "In Progress", InReview: "In Review", Done: "Done", Cancelled: "Cancelled" };
const dayLabel = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
const dueLabel = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "No due date");

export const toActivity = (taskId) => (dto) => {
    const when = new Date(dto.createdAt);

    return {
        id: dto.id,
        taskId,
        timestampLabel: `${when.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}\n${when.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`,
        summary: dto.summary.charAt(0).toUpperCase() + dto.summary.slice(1),
        actor: `by ${dto.actor?.fullName ?? "System"}`
    };
};

/** Same id rule as the other task pages: ?task= (or the page's old ?taskId=), else the first task assigned to me. */
export async function resolveTaskId() {
    const params = new URLSearchParams(location.search);
    const requested = params.get("task") || params.get("taskId");

    if (requested) {
        return requested;
    }

    return (await data.fetchMyTasks({ includeCompleted: true }))[0]?.id ?? null;
}

export async function loadChecklistState() {
    const context = await data.getContext();
    const taskId = await resolveTaskId();

    if (!taskId) {
        return null;
    }

    const [dto, activity] = await Promise.all([data.fetchTask(taskId), data.fetchTaskActivity(taskId)]);
    const projectMembers = await call((api) => api.projects.members(dto.projectId)).catch(() => []);
    const me = context.members.find((member) => member.id === context.userId);

    const members = Object.fromEntries([...projectMembers.map((member) => [member.userId, { id: member.userId, name: member.fullName, initials: initials(member.fullName) }]),
        ...dto.assignees.map((person) => [person.id, { id: person.id, name: person.fullName, initials: initials(person.fullName) }])]);

    const items = dto.checklist.slice().sort((a, b) => a.position - b.position);

    return {
        schemaVersion: 1,
        activeTaskId: dto.id,
        currentUser: { id: context.userId, name: me?.name ?? "Me", initials: me?.initials ?? "ME" },
        workspace: { id: context.workspace?.id, name: context.workspace?.name ?? "", badge: context.workspace?.type ?? "" },
        projects: { [dto.projectId]: { id: dto.projectId, name: dto.projectName } },
        members,
        tasks: {
            [dto.id]: {
                id: dto.id,
                projectId: dto.projectId,
                title: dto.title,
                status: UI_STATUS[dto.status] ?? "To Do",
                priority: dto.priority,
                dueDate: dueLabel(dto.dueDate),
                assigneeIds: dto.assignees.map((person) => person.id),
                checklistIds: items.map((item) => item.id)
            }
        },
        checklistItems: Object.fromEntries(items.map((item, index) => [item.id, { id: item.id, taskId: dto.id, title: item.title, isCompleted: item.isCompleted, order: index, displayDate: item.isCompleted ? dayLabel(item.completedAt) : "" }])),
        activities: activity.map(toActivity(dto.id))
    };
}

/**
 * Turns the page's local edits into API calls. The page keeps mutating its own state and calling
 * persistState(); push() diffs that state against what the server last confirmed.
 */
export function createChecklistSync({ onSynced, onError }) {
    let snapshot = new Map();
    let queue = Promise.resolve();

    const read = (state, taskId) => Object.values(state.checklistItems).filter((item) => item.taskId === taskId).sort((a, b) => a.order - b.order);

    const remember = (state, taskId) => {
        snapshot = new Map(read(state, taskId).map((item) => [item.id, { title: item.title, isCompleted: item.isCompleted }]));
    };

    async function run(state) {
        const task = state.tasks[state.activeTaskId];
        const items = read(state, task.id);
        const present = new Set(items.map((item) => item.id));

        for (const id of [...snapshot.keys()]) {
            if (!present.has(id)) {
                await data.deleteChecklistItem(task.id, id);
                snapshot.delete(id);
            }
        }

        for (const item of items) {
            if (!snapshot.has(item.id)) {
                const created = await data.addChecklistItem(task.id, item.title, item.order);
                const localId = item.id;

                delete state.checklistItems[localId];
                item.id = created.id;
                state.checklistItems[created.id] = item;
                task.checklistIds = task.checklistIds.map((id) => (id === localId ? created.id : id));
                snapshot.set(created.id, { title: item.title, isCompleted: false });

                if (item.isCompleted) {
                    await data.setChecklistItem(task.id, created.id, { isCompleted: true });
                    snapshot.get(created.id).isCompleted = true;
                }

                continue;
            }

            const known = snapshot.get(item.id);
            const changes = {};

            if (known.title !== item.title) changes.title = item.title;
            if (known.isCompleted !== item.isCompleted) changes.isCompleted = item.isCompleted;

            if (Object.keys(changes).length) {
                await data.setChecklistItem(task.id, item.id, changes);
                snapshot.set(item.id, { title: item.title, isCompleted: item.isCompleted });
            }
        }

        const ordered = read(state, task.id).map((item) => item.id);
        const fresh = await data.fetchTask(task.id);
        const serverOrder = fresh.checklist.slice().sort((a, b) => a.position - b.position).map((item) => item.id);

        if (ordered.join() !== serverOrder.join()) {
            await data.reorderChecklist(task.id, ordered);
        }

        const confirmed = await data.fetchTask(task.id);

        for (const item of confirmed.checklist) {
            const local = state.checklistItems[item.id];

            if (local) {
                local.displayDate = item.isCompleted ? dayLabel(item.completedAt) : "";
            }
        }

        state.activities = (await data.fetchTaskActivity(task.id)).map(toActivity(task.id));
    }

    return {
        reset: (state) => remember(state, state.activeTaskId),
        push(state) {
            queue = queue.then(() => run(state)).then(() => onSynced?.(), (error) => onError?.(error));

            return queue;
        }
    };
}
