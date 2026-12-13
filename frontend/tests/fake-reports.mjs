const TODAY = new Date(); // fixtures are relative to the real current day
/* Dashboard and report endpoints of the fake API (shapes follow Features/Reports and Features/Dashboard DTOs). */

import { dateOnly, isOverdue, listItem } from "./fake-tasks.mjs";

const STATUSES = ["Todo", "InProgress", "InReview", "Done", "Cancelled"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const days = (from, to) => {
    const out = [];

    for (let t = Date.parse(from); t <= Date.parse(to); t += 86400000) out.push(new Date(t).toISOString().slice(0, 10));

    return out;
};

const chart = (labels, series) => ({ labels, series: series.map(([name, data]) => ({ name, data })) });

export function handleReports(ctx) {
    if (handleCalendar(ctx) || handleGantt(ctx)) return true;
    const { method, path, query, state, ok, fail, requireAuth, res } = ctx;
    const d = state.domain;
    const route = `${method} ${path}`;

    const scope = () => {
        const to = query.to ?? dateOnly(0);
        const from = query.from ?? dateOnly(-29);
        const projects = d.projects.filter((p) => p.workspaceId === query.workspaceId && (!query.projectId || p.id === query.projectId));
        const ids = new Set(projects.map((p) => p.id));
        const tasks = d.tasks.filter((t) => ids.has(t.projectId) && !t.isArchived && (!query.userId || t.assignees.includes(query.userId)));
        const entries = (d.timeEntries ?? []).filter((e) => ids.has(e.projectId) && e.startedAt.slice(0, 10) >= from && e.startedAt.slice(0, 10) <= to && (!query.userId || e.userId === query.userId));

        return { from, to, range: { from, to, scope: "Team" }, projects, tasks, entries };
    };

    if (route === "GET /dashboard/overview") {
        if (!requireAuth()) return true;
        const mine = d.tasks.filter((t) => t.assignees.includes(state.user.id) && !t.isArchived);
        const open = mine.filter((t) => t.status !== "Done" && t.status !== "Cancelled");

        ok(res, {
            counts: {
                workspaces: state.workspaces.length, activeProjects: d.projects.filter((p) => !p.isArchived).length, myOpenTasks: open.length, myOverdueTasks: open.filter(isOverdue).length,
                myDueToday: open.filter((t) => t.dueDate === dateOnly(0)).length, myDueThisWeek: open.filter((t) => t.dueDate && t.dueDate >= dateOnly(0) && t.dueDate <= dateOnly(7)).length,
                unreadNotifications: 0, myTrackedSecondsLast7Days: 0, hasActiveTimer: false
            },
            taskStatusDistribution: chart(STATUSES, [["Tasks", STATUSES.map((s) => mine.filter((t) => t.status === s).length)]]),
            upcomingTasks: open.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate))).slice(0, 8).map((t) => listItem(state, t)),
            recentActivity: d.activity.slice(0, 10)
        });

        return true;
    }

    if (route === "GET /reports/dashboard") {
        if (!requireAuth()) return true;
        if (!query.workspaceId) return fail(res, 400, "validation_failed", "workspaceId is required.", { workspaceId: ["The WorkspaceId field is required."] }), true;
        const s = scope();
        const done = s.tasks.filter((t) => t.status === "Done");
        const labels = days(s.from, s.to);

        ok(res, {
            range: s.range, totalProjects: s.projects.length, activeProjects: s.projects.filter((p) => !p.isArchived).length, totalTasks: s.tasks.length, completedTasks: done.length,
            overdueTasks: s.tasks.filter(isOverdue).length, completionRatePercent: s.tasks.length ? Math.round((done.length * 100) / s.tasks.length) : 0,
            trackedSeconds: s.entries.reduce((n, e) => n + e.durationSeconds, 0), billableSeconds: s.entries.filter((e) => e.isBillable).reduce((n, e) => n + e.durationSeconds, 0),
            projectsByStatus: chart(["Active", "Completed"], [["Projects", [s.projects.length, 0]]]),
            tasksByStatus: chart(STATUSES, [["Tasks", STATUSES.map((x) => s.tasks.filter((t) => t.status === x).length)]]),
            tasksByPriority: chart(PRIORITIES, [["Tasks", PRIORITIES.map((x) => s.tasks.filter((t) => t.priority === x).length)]]),
            completedPerDay: chart(labels, [["Completed", labels.map((day) => done.filter((t) => String(t.completedAt).slice(0, 10) === day).length)]]),
            hoursByProject: chart(s.projects.map((p) => p.name), [["Hours", s.projects.map((p) => Math.round(s.entries.filter((e) => e.projectId === p.id).reduce((n, e) => n + e.durationSeconds, 0) / 36) / 100)]])
        });

        return true;
    }

    if (route === "GET /reports/projects") {
        if (!requireAuth()) return true;
        const s = scope();
        const rows = s.projects.filter((p) => !query.status || p.status === query.status).map((p) => {
            const tasks = s.tasks.filter((t) => t.projectId === p.id);
            const done = tasks.filter((t) => t.status === "Done");

            return {
                projectId: p.id, name: p.name, status: p.status, isArchived: p.isArchived, dueDate: p.dueDate ?? null, totalTasks: tasks.length, completedTasks: done.length, overdueTasks: tasks.filter(isOverdue).length,
                progressPercent: tasks.length ? Math.round((done.length * 100) / tasks.length) : 0, completedInRange: done.length, trackedSecondsInRange: s.entries.filter((e) => e.projectId === p.id).reduce((n, e) => n + e.durationSeconds, 0),
                memberCount: (d.members[p.workspaceId] ?? []).length
            };
        });

        ok(res, { range: s.range, projects: { items: rows, page: 1, pageSize: 20, totalCount: rows.length } });

        return true;
    }

    if (route === "GET /reports/productivity") {
        if (!requireAuth()) return true;
        const s = scope();
        const done = s.tasks.filter((t) => t.status === "Done");
        const labels = days(s.from, s.to);
        const people = d.members[query.workspaceId] ?? [];

        ok(res, {
            range: s.range, tasksCompleted: done.length, tasksCreated: s.tasks.length, averageCycleDays: 2.5,
            completedVsCreatedPerDay: chart(labels, [
                ["Completed", labels.map((day) => done.filter((t) => String(t.completedAt).slice(0, 10) === day).length)],
                ["Created", labels.map((day) => s.tasks.filter((t) => String(t.createdAt).slice(0, 10) === day).length)]
            ]),
            members: people.map((person) => ({
                userId: person.userId, fullName: person.fullName, tasksCompleted: done.filter((t) => t.assignees.includes(person.userId)).length,
                openAssigned: s.tasks.filter((t) => t.assignees.includes(person.userId) && t.status !== "Done" && t.status !== "Cancelled").length,
                trackedSeconds: s.entries.filter((e) => e.userId === person.userId).reduce((n, e) => n + e.durationSeconds, 0)
            }))
        });

        return true;
    }

    if (route === "GET /reports/time" || route === "GET /reports/time/export") {
        if (!requireAuth()) return true;
        const s = scope();
        const groupBy = (query.groupBy ?? "project").toLowerCase();
        const entries = query.isBillable === undefined ? s.entries : s.entries.filter((e) => e.isBillable === (query.isBillable === "true"));
        const keyOf = { project: (e) => [e.projectId, d.projects.find((p) => p.id === e.projectId)?.name], user: (e) => [e.userId, (Object.values(d.members).flat().find((m) => m.userId === e.userId) ?? {}).fullName], task: (e) => [e.taskId ?? "none", e.taskTitle ?? "No task"], day: (e) => [e.startedAt.slice(0, 10), e.startedAt.slice(0, 10)] }[groupBy] ?? ((e) => [e.projectId, ""]);
        const groups = new Map();

        for (const e of entries) {
            const [key, label] = keyOf(e);
            const row = groups.get(key) ?? { key: String(key), label: label ?? String(key), totalSeconds: 0, billableSeconds: 0, entryCount: 0 };

            row.totalSeconds += e.durationSeconds;
            row.billableSeconds += e.isBillable ? e.durationSeconds : 0;
            row.entryCount += 1;
            groups.set(key, row);
        }

        const rows = [...groups.values()];

        if (route.endsWith("/export")) {
            res.writeHead(200, { ...ctx.cors(), "content-type": "text/csv", "content-disposition": "attachment; filename=\"time-report.csv\"" });
            res.end(["Key,Label,TotalSeconds,BillableSeconds,EntryCount", ...rows.map((r) => `${r.key},${r.label},${r.totalSeconds},${r.billableSeconds},${r.entryCount}`)].join("\n"));

            return true;
        }

        ok(res, { range: s.range, groupBy, totalSeconds: rows.reduce((n, r) => n + r.totalSeconds, 0), billableSeconds: rows.reduce((n, r) => n + r.billableSeconds, 0), chart: chart(rows.map((r) => r.label), [["Hours", rows.map((r) => Math.round(r.totalSeconds / 36) / 100)]]), rows });

        return true;
    }

    return false;
}

/* ---- Calendar (Features/Calendar) ---- */
import { registerSeeder } from "./fake-domain.mjs";
import { guid } from "./fake-domain.mjs";

registerSeeder((state) => {
    const d = state.domain;
    const landing = d.projects[0];
    const at = (daysAhead, hour) => new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth(), TODAY.getUTCDate() + daysAhead, hour, 0, 0)).toISOString();

    d.events = [
        { id: guid("evnt"), workspaceId: landing.workspaceId, projectId: landing.id, projectName: landing.name, title: "Team sync", description: null, location: null, startAt: at(1, 10), endAt: at(1, 11), allDay: false, visibility: "Workspace", createdById: state.user.id },
        { id: guid("evnt"), workspaceId: landing.workspaceId, projectId: null, projectName: null, title: "Studio holiday", description: null, location: null, startAt: at(5, 0), endAt: at(6, 0), allDay: true, visibility: "Workspace", createdById: state.user.id }
    ];
});

export function handleCalendar(ctx) {
    const { method, path, query, body, state, ok, fail, requireAuth, res } = ctx;
    const d = state.domain;
    const route = `${method} ${path}`;
    let m;

    const toItem = (e) => ({ id: `event:${e.id}`, source: "Event", sourceId: e.id, title: e.title, start: e.startAt, end: e.endAt, allDay: e.allDay, workspaceId: e.workspaceId, projectId: e.projectId, projectName: e.projectName, taskStatus: null, priority: null, visibility: e.visibility, canEdit: true });

    if (route === "GET /calendar/events") {
        if (!requireAuth()) return true;
        const list = d.events.filter((e) => (!query.workspaceId || e.workspaceId === query.workspaceId) && e.endAt >= (query.from ?? "") && e.startAt <= (query.to ?? "9999"));

        ok(res, query.includeEvents === "false" ? [] : list.map(toItem));

        return true;
    }

    if (route === "POST /calendar/events") {
        if (!requireAuth() || !ctx.requireFields(["workspaceId", "title", "startAt", "endAt"])) return true;
        if (Date.parse(body.endAt) < Date.parse(body.startAt)) return fail(res, 400, "validation_failed", "The end must not be before the start.", { endAt: ["The end must not be before the start."] }), true;
        const project = d.projects.find((p) => p.id === body.projectId);
        const event = { id: guid("evnt"), workspaceId: body.workspaceId, projectId: project?.id ?? null, projectName: project?.name ?? null, title: body.title, description: body.description ?? null, location: body.location ?? null, startAt: body.startAt, endAt: body.endAt, allDay: Boolean(body.allDay), visibility: body.visibility ?? "Workspace", createdById: state.user.id };

        d.events.push(event);
        ok(res, { ...event, createdByName: state.user.fullName, canEdit: true }, 201);

        return true;
    }

    if ((m = /^(GET|PATCH|DELETE) \/calendar\/events\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const event = d.events.find((e) => e.id === m[2]);

        if (!event) return fail(res, 404, "not_found", "Event not found."), true;
        if (m[1] === "DELETE") { d.events = d.events.filter((e) => e !== event); res.writeHead(204, ctx.cors()); res.end(); return true; }
        if (m[1] === "PATCH") Object.assign(event, Object.fromEntries(Object.entries(body).filter(([, v]) => v !== null && v !== undefined)));
        ok(res, event);

        return true;
    }

    return false;
}

/* ---- Gantt and dependencies (Features/Gantt) ---- */
export function handleGantt(ctx) {
    const { method, path, body, state, ok, fail, requireAuth, res } = ctx;
    const d = state.domain;
    const route = `${method} ${path}`;
    let m;

    if ((m = /^GET \/projects\/([^/]+)\/gantt$/.exec(route))) {
        if (!requireAuth()) return true;
        const project = d.projects.find((p) => p.id === m[1]);
        const tasks = d.tasks.filter((t) => t.projectId === m[1] && !t.isArchived);

        ok(res, {
            projectId: project.id, projectName: project.name, projectStart: project.startDate, projectDue: project.dueDate, projectProgressPercent: 0, rangeStart: null, rangeEnd: null,
            tasks: tasks.map((t) => ({ id: t.id, title: t.title, status: t.status, priority: t.priority, start: t.startDate, end: t.dueDate, isMilestone: false, progressPercent: t.status === "Done" ? 100 : 0, assignees: [], dependsOn: t.dependsOn })),
            links: tasks.flatMap((t) => t.dependsOn.map((dep) => ({ taskId: t.id, dependsOnTaskId: dep }))), conflicts: [], unscheduledTaskCount: tasks.filter((t) => !t.dueDate).length
        });

        return true;
    }

    if ((m = /^POST \/tasks\/([^/]+)\/dependencies$/.exec(route))) {
        if (!requireAuth() || !ctx.requireFields(["dependsOnTaskId"])) return true;
        const task = d.tasks.find((t) => t.id === m[1]);

        if (!task) return fail(res, 404, "not_found", "Task not found."), true;
        if (task.dependsOn.includes(body.dependsOnTaskId)) return fail(res, 409, "dependency_exists", "The dependency already exists."), true;
        if (body.dependsOnTaskId === task.id) return fail(res, 422, "dependency_self", "A task cannot depend on itself."), true;
        task.dependsOn.push(body.dependsOnTaskId);
        ok(res, { taskId: task.id, dependsOnTaskId: body.dependsOnTaskId }, 201);

        return true;
    }

    if ((m = /^DELETE \/tasks\/([^/]+)\/dependencies\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const task = d.tasks.find((t) => t.id === m[1]);

        if (!task) return fail(res, 404, "not_found", "Task not found."), true;
        task.dependsOn = task.dependsOn.filter((id) => id !== m[2]);
        res.writeHead(204, ctx.cors()); res.end();

        return true;
    }

    return false;
}
