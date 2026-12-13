const TODAY = new Date(); // fixtures are relative to the real current day
/* Tasks, checklist, comments, attachments, activity and Kanban for the fake API (follows the C# DTOs). */

import { guid, registerSeeder } from "./fake-domain.mjs";

const iso = (daysAgo = 0) => new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth(), TODAY.getUTCDate(), 9, 0) - daysAgo * 86400000).toISOString();
export const dateOnly = (offset = 0) => new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth(), TODAY.getUTCDate()) + offset * 86400000).toISOString().slice(0, 10);

const STATUS_FOR_COLUMN = { "To Do": "Todo", "In Progress": "InProgress", "In Review": "InReview", Done: "Done" };

export const userRef = (state, userId) => {
    const person = Object.values(state.domain.members).flat().find((x) => x.userId === userId);

    return person ? { id: person.userId, fullName: person.fullName, avatarUrl: null } : { id: userId, fullName: "Unknown", avatarUrl: null };
};

const recount = (state, projectId) => {
    const project = state.domain.projects.find((p) => p.id === projectId);
    const tasks = state.domain.tasks.filter((t) => t.projectId === projectId && !t.isArchived);

    project._total = tasks.length;
    project._done = tasks.filter((t) => t.status === "Done").length;
};

registerSeeder((state) => {
    const d = state.domain;
    const [landing, brand] = d.projects;
    const people = d.members[landing.workspaceId];
    const me = state.user.id;

    d.tasks = [];
    d.comments = [];
    d.attachments = [];
    d.taskActivity = [];

    d.columns = {};

    for (const project of d.projects) {
        d.columns[project.id] = ["To Do", "In Progress", "In Review", "Done"].map((name, index) => ({
            id: guid("col"), projectId: project.id, name, position: index, isDefault: index === 0, mappedStatus: STATUS_FOR_COLUMN[name], wipLimit: name === "In Progress" ? 4 : null
        }));
    }

    const make = (project, title, status, priority, dueOffset, assignees, checklist = []) => {
        const column = d.columns[project.id].find((c) => c.mappedStatus === status);
        const task = {
            id: guid("task"), projectId: project.id, columnId: column.id, title, description: `${title} — details.`, priority, status,
            startDate: dateOnly(dueOffset - 5), dueDate: dueOffset === null ? null : dateOnly(dueOffset), position: d.tasks.filter((t) => t.columnId === column.id).length,
            estimateMinutes: 120, isArchived: false, archivedAt: null, completedAt: status === "Done" ? iso(1) : null, createdById: me, assignees: assignees.slice(),
            checklist: checklist.map((c, i) => ({ id: guid("chk"), title: c[0], isCompleted: c[1], position: i })), dependsOn: [], createdAt: iso(10), updatedAt: iso(1), rowVersion: "T001", trackedSeconds: 3600
        };

        d.tasks.push(task);

        return task;
    };

    make(landing, "Finalize homepage design", "InProgress", "High", 2, [me], [["Audit hero section", true], ["Check mobile layout", false], ["Final sign-off", false]]);
    make(landing, "Write landing copy", "Todo", "Medium", 5, [people[2].userId]);
    make(landing, "Review analytics events", "InReview", "Low", 8, [people[1].userId, me]);
    make(landing, "Approve wireframes", "Done", "Medium", -3, [people[2].userId]);
    make(landing, "Fix broken footer links", "Todo", "Urgent", -1, []);
    make(landing, "Optimize hero images", "InProgress", "Medium", 12, [me]);
    make(brand, "Prepare brand guideline", "Todo", "High", 6, [me]);
    make(brand, "Pick color palette", "Done", "Low", -8, [people[1].userId]);
    const archived = make(brand, "Old logo exploration", "Done", "Low", -20, [me]);

    archived.isArchived = true;
    archived.archivedAt = iso(4);

    d.tasks[0].commentsSeeded = true;
    d.comments.push({ id: guid("cmnt"), taskId: d.tasks[0].id, authorId: people[1].userId, body: "Please double-check the hero spacing.", createdAt: iso(2), editedAt: null });
    d.attachments.push({ id: guid("atch"), taskId: d.tasks[0].id, originalName: "homepage-v2.fig", contentType: "application/octet-stream", size: 2411724, uploadedById: people[1].userId, createdAt: iso(2), downloadUrl: "" });
    d.taskActivity.push({ id: guid("actv"), taskId: d.tasks[0].id, actionType: "task.created", summary: "created this task", actorId: me, detailsJson: null, createdAt: iso(10) });
    d.taskActivity.push({ id: guid("actv"), taskId: d.tasks[0].id, actionType: "task.status_changed", summary: "moved the task from To Do to In Progress", actorId: people[1].userId, detailsJson: null, createdAt: iso(3) });

    /* A task of its own for the details-page checks, so other blocks do not change what it shows. */
    const sample = make(brand, "Details sample task", "InProgress", "High", 5, [people[1].userId], [["Audit hero section", true], ["Check mobile layout", false], ["Final sign-off", false]]);

    d.comments.push({ id: guid("cmnt"), taskId: sample.id, authorId: people[1].userId, body: "Please double-check the hero spacing.", createdAt: iso(2), editedAt: null });
    d.attachments.push({ id: guid("atch"), taskId: sample.id, originalName: "homepage-v2.fig", contentType: "application/octet-stream", size: 2411724, uploadedById: people[1].userId, createdAt: iso(2), downloadUrl: "" });
    d.taskActivity.push({ id: guid("actv"), taskId: sample.id, actionType: "task.status_changed", summary: "moved the task from To Do to In Progress", actorId: people[1].userId, detailsJson: null, createdAt: iso(3) });

    d.projects.forEach((p) => recount(state, p.id));
    d.activity.push({ id: guid("actv"), workspaceId: landing.workspaceId, actionType: "project.created", summary: "created the project Landing Redesign", actorId: me, actorName: state.user.fullName, projectId: landing.id, taskId: null, createdAt: iso(9) });
    d.activity.push({ id: guid("actv"), workspaceId: landing.workspaceId, actionType: "task.status_changed", summary: "completed Approve wireframes", actorId: people[2].userId, actorName: people[2].fullName, projectId: landing.id, taskId: d.tasks[3].id, createdAt: iso(1) });
});

const page = (items, query) => {
    const size = Math.min(Number(query.pageSize) || 20, 100);
    const number = Number(query.page) || 1;

    return { items: items.slice((number - 1) * size, number * size), page: number, pageSize: size, totalCount: items.length };
};

export const isOverdue = (t) => Boolean(t.dueDate) && t.dueDate < dateOnly(0) && t.status !== "Done" && t.status !== "Cancelled";

export const listItem = (state, t) => {
    const project = state.domain.projects.find((p) => p.id === t.projectId);

    return {
        id: t.id, projectId: t.projectId, projectName: project.name, columnId: t.columnId, title: t.title, priority: t.priority, status: t.status, startDate: t.startDate, dueDate: t.dueDate,
        position: t.position, isArchived: t.isArchived, isOverdue: isOverdue(t), assignees: t.assignees.map((id) => userRef(state, id)),
        checklistDone: t.checklist.filter((c) => c.isCompleted).length, checklistTotal: t.checklist.length,
        commentCount: state.domain.comments.filter((c) => c.taskId === t.id).length, attachmentCount: state.domain.attachments.filter((c) => c.taskId === t.id).length,
        createdAt: t.createdAt, updatedAt: t.updatedAt, completedAt: t.completedAt
    };
};

const detail = (state, t) => {
    const d = state.domain;
    const project = d.projects.find((p) => p.id === t.projectId);
    const column = d.columns[t.projectId].find((c) => c.id === t.columnId);

    return {
        id: t.id, projectId: t.projectId, projectName: project.name, workspaceId: project.workspaceId, columnId: t.columnId, columnName: column?.name ?? null, title: t.title, description: t.description,
        priority: t.priority, status: t.status, startDate: t.startDate, dueDate: t.dueDate, position: t.position, estimateMinutes: t.estimateMinutes, isArchived: t.isArchived, archivedAt: t.archivedAt,
        completedAt: t.completedAt, isOverdue: isOverdue(t), progressPercent: t.checklist.length ? Math.round((t.checklist.filter((c) => c.isCompleted).length / t.checklist.length) * 100) : 0,
        createdBy: userRef(state, t.createdById), assignees: t.assignees.map((id) => userRef(state, id)),
        checklist: t.checklist.map((c) => ({ id: c.id, title: c.title, isCompleted: c.isCompleted, position: c.position, completedAt: c.isCompleted ? iso(0) : null })),
        dependsOn: t.dependsOn.map((id) => { const x = d.tasks.find((y) => y.id === id); return { taskId: id, title: x.title, status: x.status }; }),
        blocks: d.tasks.filter((y) => y.dependsOn.includes(t.id)).map((y) => ({ taskId: y.id, title: y.title, status: y.status })),
        commentCount: d.comments.filter((c) => c.taskId === t.id).length, attachmentCount: d.attachments.filter((c) => c.taskId === t.id).length, trackedSeconds: t.trackedSeconds,
        canEdit: true, canDelete: true, createdAt: t.createdAt, updatedAt: t.updatedAt, rowVersion: t.rowVersion
    };
};

const log = (state, task, actionType, summary) => state.domain.taskActivity.push({ id: guid("actv"), taskId: task.id, actionType, summary, actorId: state.user.id, detailsJson: null, createdAt: iso(0) });

const touch = (t) => { t.updatedAt = iso(0); t.rowVersion = `T${Math.random().toString(36).slice(2, 6)}`; };

const sorters = {
    dueDate: (a, b) => String(a.dueDate ?? "9999").localeCompare(String(b.dueDate ?? "9999")),
    title: (a, b) => a.title.localeCompare(b.title),
    priority: (a, b) => ["Urgent", "High", "Medium", "Low"].indexOf(a.priority) - ["Urgent", "High", "Medium", "Low"].indexOf(b.priority),
    createdAt: (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)),
    updatedAt: (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)),
    position: (a, b) => a.position - b.position
};

function filtered(state, tasks, query) {
    let list = tasks.filter((t) => t.isArchived === (query.archived === "true"));

    if (query.status) list = list.filter((t) => t.status === query.status);
    if (query.priority) list = list.filter((t) => t.priority === query.priority);
    if (query.assigneeId) list = list.filter((t) => t.assignees.includes(query.assigneeId));
    if (query.unassigned === "true") list = list.filter((t) => t.assignees.length === 0);
    if (query.overdue === "true") list = list.filter(isOverdue);
    if (query.search) list = list.filter((t) => t.title.toLowerCase().includes(String(query.search).toLowerCase()));

    return list.sort(sorters[query.sortBy] ?? sorters.position);
}

export function handleTasks(ctx) {
    const { method, path, query, body, state, ok, fail, requireAuth, requireFields, res } = ctx;
    const d = state.domain;
    const route = `${method} ${path}`;
    let m;

    /* The real API creates the default Kanban columns with every new project. */
    for (const project of d?.projects ?? []) {
        d.columns[project.id] ??= ["To Do", "In Progress", "In Review", "Done"].map((name, index) => ({
            id: guid("col"), projectId: project.id, name, position: index, isDefault: index === 0, mappedStatus: STATUS_FOR_COLUMN[name], wipLimit: name === "In Progress" ? 4 : null
        }));
    }

    const noContent = () => { res.writeHead(204, ctx.cors()); res.end(); };
    const find = (id) => d.tasks.find((t) => t.id === id);
    const notFound = () => { fail(res, 404, "not_found", "Task not found."); return true; };

    if ((m = /^GET \/projects\/([^/]+)\/tasks$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(res, page(filtered(state, d.tasks.filter((t) => t.projectId === m[1]), query).map((t) => listItem(state, t)), query));

        return true;
    }

    if (route === "GET /tasks/mine") {
        if (!requireAuth()) return true;
        const mine = d.tasks.filter((t) => t.assignees.includes(state.user.id) && (!query.workspaceId || d.projects.find((p) => p.id === t.projectId).workspaceId === query.workspaceId)
            && (!query.projectId || t.projectId === query.projectId) && (query.includeCompleted === "true" || t.status !== "Done"));

        ok(res, page(filtered(state, mine, query).map((t) => listItem(state, t)), query));

        return true;
    }

    if ((m = /^POST \/projects\/([^/]+)\/tasks$/.exec(route))) {
        if (!requireAuth() || !requireFields(["title"])) return true;
        if (body.startDate && body.dueDate && body.dueDate < body.startDate) { fail(res, 400, "validation_failed", "bad dates", { dueDate: ["Due date cannot be before the start date."] }); return true; }
        const status = body.status ?? "Todo";
        const column = d.columns[m[1]].find((c) => c.mappedStatus === status) ?? d.columns[m[1]][0];
        const task = {
            id: guid("task"), projectId: m[1], columnId: body.columnId ?? column.id, title: body.title, description: body.description ?? null, priority: body.priority ?? "Medium", status,
            startDate: body.startDate ?? null, dueDate: body.dueDate ?? null, position: d.tasks.filter((t) => t.columnId === column.id).length, estimateMinutes: body.estimateMinutes ?? null,
            isArchived: false, archivedAt: null, completedAt: null, createdById: state.user.id, assignees: body.assigneeIds ?? [], checklist: [], dependsOn: [], createdAt: iso(0), updatedAt: iso(0), rowVersion: "T001", trackedSeconds: 0
        };

        d.tasks.push(task);
        recount(state, m[1]);
        log(state, task, "task.created", "created this task");
        ok(res, detail(state, task), 201);

        return true;
    }

    if ((m = /^(GET|PATCH|DELETE) \/tasks\/([^/]+)$/.exec(route)) && m[2] !== "mine") {
        if (!requireAuth()) return true;
        const task = find(m[2]);

        if (!task) return notFound();

        if (m[1] === "DELETE") {
            d.tasks = d.tasks.filter((t) => t !== task);
            recount(state, task.projectId);

            return noContent(), true;
        }

        if (m[1] === "PATCH") {
            if (body.rowVersion && body.rowVersion !== task.rowVersion) { fail(res, 409, "conflict", "The task was changed by someone else."); return true; }
            if (body.title !== undefined && !String(body.title).trim()) { fail(res, 400, "validation_failed", "bad title", { title: ["The Title field is required."] }); return true; }
            for (const key of ["title", "description", "priority", "startDate", "dueDate", "estimateMinutes"]) if (body[key] !== undefined) task[key] = body[key];
            if (body.clearDueDate) task.dueDate = null;
            if (body.clearStartDate) task.startDate = null;
            touch(task);
            log(state, task, "task.updated", "updated the task details");
        }
        ok(res, detail(state, task));

        return true;
    }

    if ((m = /^PATCH \/tasks\/([^/]+)\/status$/.exec(route))) {
        if (!requireAuth() || !requireFields(["status"])) return true;
        const task = find(m[1]);

        if (!task) return notFound();
        const previous = task.status;
        const column = d.columns[task.projectId].find((c) => c.mappedStatus === body.status);

        task.status = body.status;
        if (column) task.columnId = column.id;
        task.completedAt = body.status === "Done" ? iso(0) : null;
        touch(task);
        recount(state, task.projectId);
        log(state, task, "task.status_changed", `moved the task from ${previous} to ${body.status}`);
        ok(res, detail(state, task));

        return true;
    }

    if ((m = /^PATCH \/tasks\/([^/]+)\/position$/.exec(route))) {
        if (!requireAuth() || !requireFields(["columnId", "position"])) return true;
        const task = find(m[1]);
        const column = d.columns[task.projectId].find((c) => c.id === body.columnId);

        task.columnId = column.id;
        if (column.mappedStatus) task.status = column.mappedStatus;
        task.position = body.position;
        touch(task);
        recount(state, task.projectId);
        ok(res, detail(state, task));

        return true;
    }

    if ((m = /^POST \/tasks\/([^/]+)\/(archive|restore)$/.exec(route))) {
        if (!requireAuth()) return true;
        const task = find(m[1]);

        task.isArchived = m[2] === "archive"; task.archivedAt = task.isArchived ? iso(0) : null;
        touch(task);
        recount(state, task.projectId);
        log(state, task, task.isArchived ? "TaskArchived" : "TaskRestored", task.isArchived ? "archived the task" : "restored the task");
        ok(res, detail(state, task));

        return true;
    }

    if ((m = /^(POST|DELETE) \/tasks\/([^/]+)\/assignees(?:\/([^/]+))?$/.exec(route))) {
        if (!requireAuth()) return true;
        const task = find(m[2]);

        if (m[1] === "POST") {
            if (!task.assignees.includes(body.userId)) task.assignees.push(body.userId);
            ok(res, detail(state, task), 201);
        } else {
            task.assignees = task.assignees.filter((id) => id !== m[3]);

            return noContent(), true;
        }

        return true;
    }

    if ((m = /^GET \/tasks\/([^/]+)\/checklist$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(res, detail(state, find(m[1])).checklist);

        return true;
    }

    if ((m = /^POST \/tasks\/([^/]+)\/checklist$/.exec(route))) {
        if (!requireAuth() || !requireFields(["title"])) return true;
        const task = find(m[1]);
        const item = { id: guid("chk"), title: body.title, isCompleted: false, position: task.checklist.length };

        task.checklist.push(item);
        ok(res, { ...item, completedAt: null }, 201);

        return true;
    }

    if ((m = /^POST \/tasks\/([^/]+)\/checklist\/reorder$/.exec(route))) {
        if (!requireAuth()) return true;
        const task = find(m[1]);

        task.checklist = body.itemIds.map((id, index) => ({ ...task.checklist.find((c) => c.id === id), position: index }));
        ok(res, detail(state, task).checklist);

        return true;
    }

    if ((m = /^(PATCH|DELETE) \/tasks\/([^/]+)\/checklist\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const task = find(m[2]);

        if (m[1] === "DELETE") {
            task.checklist = task.checklist.filter((c) => c.id !== m[3]);

            return noContent(), true;
        }
        const item = task.checklist.find((c) => c.id === m[3]);

        if (body.title !== undefined) item.title = body.title;
        if (body.isCompleted !== undefined) item.isCompleted = body.isCompleted;
        ok(res, { ...item, completedAt: item.isCompleted ? iso(0) : null });

        return true;
    }

    if ((m = /^GET \/tasks\/([^/]+)\/comments$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(res, page(d.comments.filter((c) => c.taskId === m[1]).map((c) => ({
            id: c.id, taskId: c.taskId, author: userRef(state, c.authorId), body: c.body, createdAt: c.createdAt, editedAt: c.editedAt, canEdit: c.authorId === state.user.id, canDelete: true
        })), query));

        return true;
    }

    if ((m = /^POST \/tasks\/([^/]+)\/comments$/.exec(route))) {
        if (!requireAuth() || !requireFields(["body"])) return true;
        const c = { id: guid("cmnt"), taskId: m[1], authorId: state.user.id, body: body.body, createdAt: iso(0), editedAt: null };

        d.comments.push(c);
        log(state, find(m[1]), "task.comment_added", "commented on the task");
        ok(res, { id: c.id, taskId: c.taskId, author: userRef(state, c.authorId), body: c.body, createdAt: c.createdAt, editedAt: null, canEdit: true, canDelete: true }, 201);

        return true;
    }

    if ((m = /^(PATCH|DELETE) \/comments\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const c = d.comments.find((x) => x.id === m[2]);

        if (m[1] === "DELETE") {
            d.comments = d.comments.filter((x) => x !== c);

            return noContent(), true;
        }
        c.body = body.body; c.editedAt = iso(0);
        ok(res, { id: c.id, taskId: c.taskId, author: userRef(state, c.authorId), body: c.body, createdAt: c.createdAt, editedAt: c.editedAt, canEdit: true, canDelete: true });

        return true;
    }

    if ((m = /^GET \/tasks\/([^/]+)\/attachments$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(res, d.attachments.filter((a) => a.taskId === m[1]).map((a) => ({ ...a, uploadedBy: userRef(state, a.uploadedById) })));

        return true;
    }

    if ((m = /^POST \/tasks\/([^/]+)\/attachments$/.exec(route))) {
        if (!requireAuth()) return true;
        const text = ctx.raw.toString("latin1");
        const name = /filename="([^"]+)"/.exec(text)?.[1];

        if (!name) { fail(res, 400, "validation_failed", "A file is required.", { file: ["A file is required."] }); return true; }
        const a = { id: guid("atch"), taskId: m[1], originalName: name, contentType: /Content-Type: ([^\r\n]+)/.exec(text)?.[1] ?? "application/octet-stream", size: ctx.raw.length, uploadedById: state.user.id, createdAt: iso(0), downloadUrl: "" };

        a.downloadUrl = `/api/v1/attachments/${a.id}/download`;
        d.attachments.push(a);
        log(state, find(m[1]), "task.attachment_added", `uploaded ${name}`);
        ok(res, { ...a, uploadedBy: userRef(state, a.uploadedById) }, 201);

        return true;
    }

    if ((m = /^GET \/attachments\/([^/]+)\/download$/.exec(route))) {
        if (!requireAuth()) return true;
        const a = d.attachments.find((x) => x.id === m[1]);

        res.writeHead(200, { "Content-Type": a.contentType, "Content-Disposition": `attachment; filename="${a.originalName}"`, ...ctx.cors() });
        res.end("fake file body");

        return true;
    }

    if ((m = /^DELETE \/attachments\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        d.attachments = d.attachments.filter((a) => a.id !== m[1]);

        return noContent(), true;
    }

    if ((m = /^GET \/tasks\/([^/]+)\/activity$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(res, page(d.taskActivity.filter((a) => a.taskId === m[1]).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((a) => ({
            id: a.id, actionType: a.actionType, summary: a.summary, actor: userRef(state, a.actorId), detailsJson: a.detailsJson, createdAt: a.createdAt
        })), query));

        return true;
    }

    /* ---------- Kanban ---------- */

    if ((m = /^GET \/projects\/([^/]+)\/kanban$/.exec(route))) {
        if (!requireAuth()) return true;
        const project = d.projects.find((p) => p.id === m[1]);
        const columns = d.columns[m[1]].slice().sort((a, b) => a.position - b.position);

        ok(res, {
            projectId: project.id, projectName: project.name, isReadOnly: false,
            columns: columns.map((column) => {
                const cards = d.tasks.filter((t) => t.columnId === column.id && !t.isArchived).sort(sorters.position);

                return {
                    column: { id: column.id, projectId: column.projectId, name: column.name, position: column.position, isDefault: column.isDefault, mappedStatus: column.mappedStatus ?? null, wipLimit: column.wipLimit, taskCount: cards.length },
                    cards: cards.map((t) => ({ id: t.id, title: t.title, priority: t.priority, status: t.status, dueDate: t.dueDate, position: t.position, isOverdue: isOverdue(t), assignees: t.assignees.map((id) => userRef(state, id)),
                        checklistDone: t.checklist.filter((c) => c.isCompleted).length, checklistTotal: t.checklist.length, commentCount: d.comments.filter((c) => c.taskId === t.id).length, attachmentCount: 0 }))
                };
            })
        });

        return true;
    }

    if ((m = /^GET \/projects\/([^/]+)\/kanban\/columns$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(res, d.columns[m[1]].map((c) => ({ ...c, taskCount: d.tasks.filter((t) => t.columnId === c.id && !t.isArchived).length })));

        return true;
    }

    if ((m = /^POST \/projects\/([^/]+)\/kanban\/columns$/.exec(route))) {
        if (!requireAuth() || !requireFields(["name"])) return true;
        const column = { id: guid("col"), projectId: m[1], name: body.name, position: body.position ?? d.columns[m[1]].length, isDefault: Boolean(body.isDefault), mappedStatus: body.mappedStatus ?? null, wipLimit: body.wipLimit ?? null };

        d.columns[m[1]].push(column);
        ok(res, { ...column, taskCount: 0 }, 201);

        return true;
    }

    if ((m = /^(PATCH|DELETE) \/kanban\/columns\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const projectId = Object.keys(d.columns).find((p) => d.columns[p].some((c) => c.id === m[2]));
        const column = d.columns[projectId].find((c) => c.id === m[2]);

        if (m[1] === "DELETE") {
            const target = query.moveTasksTo;

            d.tasks.filter((t) => t.columnId === column.id).forEach((t) => { t.columnId = target; });
            d.columns[projectId] = d.columns[projectId].filter((c) => c !== column);

            return noContent(), true;
        }
        for (const key of ["name", "mappedStatus", "wipLimit", "isDefault", "position"]) if (body[key] !== undefined && body[key] !== null) column[key] = body[key];
        if (body.clearWipLimit) column.wipLimit = null;
        if (body.clearMappedStatus) column.mappedStatus = null;
        ok(res, { ...column, taskCount: d.tasks.filter((t) => t.columnId === column.id).length });

        return true;
    }

    if ((m = /^POST \/projects\/([^/]+)\/kanban\/reorder$/.exec(route))) {
        if (!requireAuth()) return true;
        for (const entry of body.columns ?? []) {
            const column = d.columns[m[1]].find((c) => c.id === entry.columnId);

            entry.taskIds.forEach((taskId, index) => {
                const task = find(taskId);

                task.columnId = column.id; task.position = index;
                if (column.mappedStatus) task.status = column.mappedStatus;
            });
        }
        (body.columnOrder ?? []).forEach((columnId, index) => { d.columns[m[1]].find((c) => c.id === columnId).position = index; });
        recount(state, m[1]);
        ok(res, { message: "saved" });

        return true;
    }

    return false;
}
