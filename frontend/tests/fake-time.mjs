const TODAY = new Date(); // fixtures are relative to the real current day
/* Timers, time entries and timesheets for the fake API (follows Features/TimeTracking DTOs). */

import { guid, registerSeeder } from "./fake-domain.mjs";

const at = (daysAgo, hour) => new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth(), TODAY.getUTCDate() - daysAgo, hour, 0, 0)).toISOString();

registerSeeder((state) => {
    const d = state.domain;
    const [landing, brand] = d.projects;
    const people = d.members[landing.workspaceId];
    const me = state.user.id;
    const task = d.tasks.find((t) => t.projectId === landing.id);

    d.timer = null;
    d.timeEntries = [];

    const add = (project, userId, daysAgo, hours, billable, taskRef = null, note = "") => {
        const person = people.find((p) => p.userId === userId);

        d.timeEntries.push({
            id: guid("tent"), userId, userName: person.fullName, workspaceId: project.workspaceId, projectId: project.id, projectName: project.name, taskId: taskRef?.id ?? null, taskTitle: taskRef?.title ?? null,
            startedAt: at(daysAgo, 8), endedAt: at(daysAgo, 8 + hours), durationSeconds: hours * 3600, description: note, isBillable: billable, source: "Manual", createdAt: at(daysAgo, 12), updatedAt: at(daysAgo, 12), canEdit: true
        });
    };

    add(landing, me, 1, 2, true, task, "Homepage polish");
    add(landing, me, 2, 3, true, task, "Wireframe review");
    add(brand, me, 3, 1, false, null, "Brand workshop");
    add(landing, people[1].userId, 1, 4, true, null, "Copywriting");
    add(brand, people[2].userId, 4, 2, true, null, "Logo drafts");
});

export function handleTime(ctx) {
    const { method, path, query, body, state, ok, fail, requireAuth, res } = ctx;
    const d = state.domain;
    const route = `${method} ${path}`;
    let m;

    const noContent = () => { res.writeHead(204, ctx.cors()); res.end(); };
    const person = (id) => Object.values(d.members).flat().find((x) => x.userId === id);
    const timerDto = () => {
        const t = d.timer;
        const project = d.projects.find((p) => p.id === t.projectId);
        const task = d.tasks.find((x) => x.id === t.taskId);
        const running = t.status === "Running";
        const elapsed = t.accumulatedSeconds + (running ? Math.floor((Date.now() - Date.parse(t.runningSince)) / 1000) : 0);

        return { projectId: t.projectId, projectName: project.name, taskId: t.taskId ?? null, taskTitle: task?.title ?? null, description: t.description ?? null, isBillable: t.isBillable, status: t.status, startedAt: t.startedAt, runningSince: running ? t.runningSince : null, accumulatedSeconds: t.accumulatedSeconds, elapsedSeconds: elapsed, serverNow: new Date().toISOString() };
    };

    if (route === "GET /timers/active") { if (!requireAuth()) return true; ok(res, { active: d.timer ? timerDto() : null }); return true; }

    if (route === "POST /timers/start") {
        if (!requireAuth()) return true;
        if (!body.projectId) return fail(res, 400, "validation_failed", "projectId is required.", { projectId: ["The ProjectId field is required."] }), true;
        if (d.timer) return fail(res, 409, "timer_already_running", "A timer is already running."), true;
        const now = new Date().toISOString();

        d.timer = { projectId: body.projectId, taskId: body.taskId ?? null, description: body.description ?? null, isBillable: Boolean(body.isBillable), status: "Running", startedAt: now, runningSince: now, accumulatedSeconds: 0 };
        ok(res, timerDto(), 200);

        return true;
    }

    if (route === "POST /timers/pause" || route === "POST /timers/resume") {
        if (!requireAuth()) return true;
        if (!d.timer) return fail(res, 409, "no_active_timer", "There is no active timer."), true;
        if (route.endsWith("pause")) {
            d.timer.accumulatedSeconds += Math.floor((Date.now() - Date.parse(d.timer.runningSince)) / 1000);
            d.timer.status = "Paused"; d.timer.runningSince = null;
        } else { d.timer.status = "Running"; d.timer.runningSince = new Date().toISOString(); }
        ok(res, timerDto());

        return true;
    }

    if (route === "POST /timers/stop") {
        if (!requireAuth()) return true;
        if (!d.timer) return fail(res, 409, "no_active_timer", "There is no active timer."), true;
        const seconds = Math.max(1, d.timer.accumulatedSeconds + (d.timer.status === "Running" ? Math.floor((Date.now() - Date.parse(d.timer.runningSince)) / 1000) : 0));
        const project = d.projects.find((p) => p.id === d.timer.projectId);
        const task = d.tasks.find((x) => x.id === d.timer.taskId);
        const entry = { id: guid("tent"), userId: state.user.id, userName: state.user.fullName, workspaceId: project.workspaceId, projectId: project.id, projectName: project.name, taskId: task?.id ?? null, taskTitle: task?.title ?? null, startedAt: d.timer.startedAt, endedAt: new Date().toISOString(), durationSeconds: seconds, description: d.timer.description, isBillable: d.timer.isBillable, source: "Timer", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), canEdit: true };

        d.timeEntries.push(entry);
        d.timer = null;
        ok(res, { entry });

        return true;
    }

    if (route === "DELETE /timers/active") { if (!requireAuth()) return true; d.timer = null; noContent(); return true; }

    if (route === "GET /time-entries") {
        if (!requireAuth()) return true;
        let list = d.timeEntries.filter((e) => (!query.workspaceId || e.workspaceId === query.workspaceId) && (query.allUsers === "true" || e.userId === (query.userId ?? state.user.id)) && (!query.projectId || e.projectId === query.projectId));

        if (query.from) list = list.filter((e) => e.startedAt >= query.from);
        if (query.to) list = list.filter((e) => e.startedAt < query.to);
        list = list.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
        const size = Math.min(Number(query.pageSize) || 20, 100);
        const number = Number(query.page) || 1;

        ok(res, { items: list.slice((number - 1) * size, number * size), page: number, pageSize: size, totalCount: list.length });

        return true;
    }

    if (route === "POST /time-entries") {
        if (!requireAuth() || !ctx.requireFields(["projectId", "startedAt", "endedAt"])) return true;
        if (Date.parse(body.endedAt) <= Date.parse(body.startedAt)) return fail(res, 400, "validation_failed", "The end time must be after the start time.", { endedAt: ["The end time must be after the start time."] }), true;
        const project = d.projects.find((p) => p.id === body.projectId);
        const task = d.tasks.find((x) => x.id === body.taskId);
        const entry = { id: guid("tent"), userId: state.user.id, userName: state.user.fullName, workspaceId: project.workspaceId, projectId: project.id, projectName: project.name, taskId: task?.id ?? null, taskTitle: task?.title ?? null, startedAt: body.startedAt, endedAt: body.endedAt, durationSeconds: Math.round((Date.parse(body.endedAt) - Date.parse(body.startedAt)) / 1000), description: body.description ?? null, isBillable: Boolean(body.isBillable), source: "Manual", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), canEdit: true };

        d.timeEntries.push(entry);
        ok(res, entry, 201);

        return true;
    }

    if ((m = /^(GET|PATCH|DELETE) \/time-entries\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const entry = d.timeEntries.find((e) => e.id === m[2]);

        if (!entry) return fail(res, 404, "not_found", "Time entry not found."), true;
        if (m[1] === "DELETE") { d.timeEntries = d.timeEntries.filter((e) => e !== entry); noContent(); return true; }
        if (m[1] === "PATCH") {
            for (const key of ["startedAt", "endedAt", "description", "isBillable"]) if (body[key] !== undefined && body[key] !== null) entry[key] = body[key];
            if (body.taskId) { entry.taskId = body.taskId; entry.taskTitle = d.tasks.find((x) => x.id === body.taskId)?.title ?? null; }
            if (body.clearTask) { entry.taskId = null; entry.taskTitle = null; }
            entry.durationSeconds = Math.round((Date.parse(entry.endedAt) - Date.parse(entry.startedAt)) / 1000);
        }
        ok(res, entry);

        return true;
    }

    if (route === "GET /timesheets") {
        if (!requireAuth()) return true;
        const mine = d.timeEntries.filter((e) => e.userId === (query.userId ?? state.user.id) && e.startedAt.slice(0, 10) >= query.from && e.startedAt.slice(0, 10) <= query.to);
        const total = (list) => list.reduce((n, e) => n + e.durationSeconds, 0);
        const bucket = (key, name) => [...new Set(mine.map((e) => e[key]))].filter(Boolean).map((id) => { const list = mine.filter((e) => e[key] === id); return { id, name: list[0][name], totalSeconds: total(list), billableSeconds: total(list.filter((e) => e.isBillable)) }; });
        const days = [...new Set(mine.map((e) => e.startedAt.slice(0, 10)))].sort().map((date) => { const list = mine.filter((e) => e.startedAt.slice(0, 10) === date); return { date, totalSeconds: total(list), billableSeconds: total(list.filter((e) => e.isBillable)), entryCount: list.length }; });

        ok(res, { from: query.from, to: query.to, timeZone: query.timeZone ?? "UTC", userId: state.user.id, userName: state.user.fullName, totalSeconds: total(mine), billableSeconds: total(mine.filter((e) => e.isBillable)), days, byProject: bucket("projectId", "projectName"), byTask: bucket("taskId", "taskTitle") });

        return true;
    }

    return false;
}
