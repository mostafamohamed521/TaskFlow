/* One hydrated snapshot (members, projects, tasks, time entries, active timer) for the Time Tracking, Reports,
   Calendar and Scheduling pages. The mock services those pages read keep their synchronous signatures; in API mode
   their bodies read this snapshot and write through to the backend (see the "API mode" blocks in each service). */

import * as data from "./api-task-data.js";
import { call } from "../../api/client.js";

const HISTORY_DAYS = 120;
const UI_STATUS = { Todo: "todo", InProgress: "in-progress", InReview: "in-progress", Done: "done" };

export const toEntry = (dto) => ({
    id: dto.id,
    source: dto.source === "Timer" ? "timer" : "manual",
    workspaceId: dto.workspaceId,
    projectId: dto.projectId,
    projectName: dto.projectName,
    taskId: dto.taskId ?? null,
    taskTitle: dto.taskTitle ?? null,
    memberId: dto.userId,
    memberName: dto.userName,
    startedAt: dto.startedAt,
    endedAt: dto.endedAt,
    durationSeconds: dto.durationSeconds,
    isBillable: Boolean(dto.isBillable),
    note: dto.description ?? "",
    canEdit: dto.canEdit !== false
});

export const toTimer = (dto, memberId, workspaceId, skewMs = 0) => (dto ? {
    status: dto.status === "Running" ? "running" : "paused",
    workspaceId,
    projectId: dto.projectId,
    taskId: dto.taskId ?? null,
    memberId,
    startedAt: dto.startedAt,
    accumulatedSeconds: dto.accumulatedSeconds,
    lastResumedAt: dto.runningSince ? new Date(Date.parse(dto.runningSince) - skewMs).toISOString() : null,
    note: dto.description ?? "",
    isBillable: Boolean(dto.isBillable)
} : null);

async function loadEntries(workspaceId, canViewTeam) {
    const from = new Date(Date.now() - HISTORY_DAYS * 86400000).toISOString();
    const items = [];

    for (let page = 1; page <= 20; page += 1) {
        const result = await call((api) => api.time.entries({ workspaceId, from, allUsers: canViewTeam || undefined, page, pageSize: 100 }));

        items.push(...result.items);

        if (items.length >= result.totalCount || result.items.length === 0) {
            break;
        }
    }

    return items.map(toEntry);
}

let snapshotPromise = null;

export function hydrate(force = false) {
    if (!snapshotPromise || force) {
        snapshotPromise = (async () => {
            const context = await data.getContext(force);
            const workspace = context.workspace;

            if (!workspace) {
                return { workspaceId: null, userId: context.userId, role: "member", canViewTeam: false, members: [], projects: [], tasks: [], entries: [], timer: null, skewMs: 0 };
            }

            const me = context.members.find((member) => member.id === context.userId);
            const role = String(me?.role ?? "member").toLowerCase();
            const canViewTeam = role === "owner" || role === "admin";
            const [dtos, entries, active] = await Promise.all([
                data.fetchProjectTasks(context.projects.map((project) => project.id), { archived: false }),
                loadEntries(workspace.id, canViewTeam).catch(() => []),
                call((api) => api.time.activeTimer()).catch(() => ({ active: null }))
            ]);
            const skewMs = active.active ? Date.now() - Date.parse(active.active.serverNow) : 0;

            return {
                workspaceId: workspace.id,
                workspaceName: workspace.name,
                userId: context.userId,
                role,
                canViewTeam,
                members: context.members.map((member) => ({ id: member.id, workspaceId: workspace.id, name: member.name, email: member.email, role: String(member.role).toLowerCase() })),
                projects: context.projects.map((project) => ({ id: project.id, workspaceId: workspace.id, name: project.name, status: "active" })),
                tasks: dtos.filter((dto) => dto.status !== "Cancelled").map((dto) => ({
                    id: dto.id,
                    projectId: dto.projectId,
                    title: dto.title,
                    status: UI_STATUS[dto.status] ?? "todo",
                    assigneeIds: dto.assignees.map((person) => person.id),
                    startDate: dto.startDate ?? null,
                    dueDate: dto.dueDate ?? null,
                    completedAt: dto.completedAt ?? null
                })),
                entries,
                timer: toTimer(active.active, context.userId, workspace.id, skewMs),
                skewMs
            };
        })();
    }

    return snapshotPromise;
}

/** Whether the server currently holds a running or paused timer for this user (shared by the timer and entries services). */
export const timerFlag = { active: false };

export async function stopServerTimer() {
    timerFlag.active = false;

    return (await call((api) => api.time.stop())).entry;
}

/** Surfaces a failed background write: the page shows one banner and the caller reloads from the server. */
export function reportWriteError(error) {
    window.dispatchEvent(new CustomEvent("tf:live-write-error", { detail: { message: error?.message || "The change could not be saved." } }));
}

if (typeof window !== "undefined" && !window.__tfLiveWriteErrorBanner) {
    window.__tfLiveWriteErrorBanner = true;
    window.addEventListener("tf:live-write-error", (event) => {
        const box = document.createElement("div");

        box.setAttribute("role", "alert");
        box.style.cssText = "position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:9999;max-width:90vw;padding:12px 18px;border-radius:12px;background:#7a2e2e;color:#fff;box-shadow:0 6px 24px rgba(0,0,0,.25)";
        box.textContent = event.detail.message;
        document.body.append(box);
        window.setTimeout(() => box.remove(), 6000);
    });
}


/* ---- helpers for the report/calendar/scheduling mocks that keep their own task shape ---- */

const REPORT_STATUS = { todo: "not_started", "in-progress": "in_progress", done: "done" };

export const toReportTasks = (snapshot) => snapshot.tasks.map((task) => ({
    id: task.id,
    projectId: task.projectId,
    title: task.title,
    startDate: task.startDate,
    dueDate: task.dueDate,
    status: REPORT_STATUS[task.status] ?? "not_started",
    completedAt: task.completedAt,
    estimateMinutes: null,
    assigneeIds: task.assigneeIds,
    group: ""
}));

export const toReportEntries = (snapshot) => snapshot.entries.map((entry) => ({
    id: entry.id,
    projectId: entry.projectId,
    taskId: entry.taskId,
    userId: entry.memberId,
    source: entry.source,
    startedAt: entry.startedAt,
    durationSeconds: entry.durationSeconds
}));

export const todayKey = () => {
    const now = new Date();

    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
