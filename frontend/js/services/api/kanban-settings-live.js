/* Live data for pages/app/kanban/settings.html (js/pages/kanban/settings.js). */

import * as data from "./api-task-data.js";
import { call } from "../../api/client.js";

const STATUS_KEY = { Todo: "todo", InProgress: "in_progress", InReview: "in_review", Done: "done", Cancelled: "cancelled" };
/* Colours are a display choice of this page; the backend does not store them. */
const COLOR_BY_POSITION = ["slate", "sage", "terracotta", "olive"];
const PRIORITY_UI = { Low: "low", Medium: "medium", High: "high", Urgent: "high" };

const slug = (name) => String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "custom_stage";

export const toColumn = (dto, index) => ({
    id: dto.id,
    name: dto.name,
    statusKey: dto.mappedStatus ? STATUS_KEY[dto.mappedStatus] : slug(dto.name),
    mappedStatus: dto.mappedStatus ?? null,
    colorToken: COLOR_BY_POSITION[index % COLOR_BY_POSITION.length],
    order: dto.position ?? index,
    wipLimit: dto.wipLimit ?? null,
    isDone: dto.mappedStatus === "Done"
});

export async function loadSettingsState() {
    const context = await data.getContext();
    const requested = new URLSearchParams(location.search).get("project");
    const project = context.projects.find((item) => item.id === requested) ?? context.projects[0] ?? null;

    if (!project) {
        return null;
    }

    const board = await call((api) => api.kanban.board(project.id));
    const columns = board.columns.map((entry) => entry.column).sort((a, b) => a.position - b.position).map(toColumn);
    const me = context.members.find((member) => member.id === context.userId);
    const canManage = !board.isReadOnly && ["Owner", "Admin"].includes(me?.role);
    const tasks = board.columns.flatMap((entry) => entry.cards.map((card) => ({
        id: card.id,
        projectId: project.id,
        title: card.title,
        status: STATUS_KEY[card.status] ?? card.status,
        columnId: entry.column.id,
        priority: PRIORITY_UI[card.priority] ?? "medium",
        isArchived: false
    })));

    return {
        schemaVersion: 1,
        currentUser: {
            id: context.userId,
            initials: me?.initials ?? "?",
            name: me?.name ?? "",
            workspaceName: context.workspace.name,
            workspacePlan: context.workspace.type ?? "",
            role: canManage ? "owner" : "viewer"
        },
        project: { id: project.id, name: project.name },
        board: {
            id: board.projectId,
            projectId: project.id,
            enforceWipLimits: true,
            defaultColumnId: board.columns.map((entry) => entry.column).find((column) => column.isDefault)?.id ?? columns[0]?.id,
            columns
        },
        tasks
    };
}

/**
 * Turns the edited draft into API calls: create new columns, update changed ones, delete removed ones (their tasks move
 * to the destination the user picked) and finally store the order. Returns when the server confirms everything.
 */
export async function saveBoard(projectId, persisted, draft, persistedTasks, tasksDraft) {
    const before = new Map(persisted.columns.map((column) => [column.id, column]));
    const after = draft.columns;
    const created = new Map();

    for (const [index, column] of after.entries()) {
        if (before.has(column.id)) {
            continue;
        }

        const dto = await data.createColumn(projectId, {
            name: column.name,
            position: index,
            wipLimit: column.wipLimit ?? undefined
        });

        created.set(column.id, dto.id);
    }

    const real = (id) => created.get(id) ?? id;

    for (const column of after) {
        const old = before.get(column.id);

        if (!old) {
            continue;
        }

        const patch = {};

        if (old.name !== column.name) patch.name = column.name;
        if ((old.wipLimit ?? null) !== (column.wipLimit ?? null)) {
            if (column.wipLimit === null || column.wipLimit === undefined) patch.clearWipLimit = true;
            else patch.wipLimit = column.wipLimit;
        }

        if (Object.keys(patch).length) {
            await data.updateColumn(column.id, patch);
        }
    }

    const defaultId = real(draft.defaultColumnId);

    if (defaultId && defaultId !== persisted.defaultColumnId) {
        await data.updateColumn(defaultId, { isDefault: true });
    }

    const removed = persisted.columns.filter((column) => !after.some((entry) => entry.id === column.id));

    for (const column of removed) {
        const moved = tasksDraft.find((task) => persistedTasks.some((t) => t.id === task.id && t.columnId === column.id) && task.columnId !== column.id);
        const destination = real(moved?.columnId ?? defaultId ?? after[0]?.id);

        await data.deleteColumn(column.id, destination);
    }

    /* Order: columns whose index changed get their final position (created columns were created at their index). */
    for (const [index, column] of after.entries()) {
        const old = before.get(column.id);

        if (old && old.order !== index) {
            await data.updateColumn(column.id, { position: index });
        }
    }

    return loadSettingsState();
}
