/* ========================================
   MOCK TIME ENTRIES DEMO LOADER

   Creates sample entries for the signed-in member, only on
   initial demo setup or when the person clicks "Load demo entries".
   Saved through mock-time-entries-service so Dashboard, Entries,
   Timesheets and Reports derive identical totals.
======================================== */

import { store } from "../../core/storage.js";
import { addDays, getWeekRange, resolveTimeZone, todayKey, zonedTimeToDate } from "../../modules/dates/date-utils.js";
import { getTasks } from "./mock-planning-seed.js";
import { addTimeEntry, deleteTimeEntry, listTimeEntries } from "./mock-time-entries-service.js";


const DURATIONS = [3600, 5400, 1800, 7200, 2700];
const DAYS_BACK = 14;


function seedFlagKey(workspaceId, memberId) {
    return `demo-entries-seeded:${workspaceId}:${memberId}`;
}


/**
 * Deterministic current-week demo dataset for My Creative Studio:
 * - Today: 4h 35m (2h 15m + 1h 30m + 0h 50m)
 * - This Week: 22h 10m (TaskFlow Web App 10h 20m, ResistMap Platform 7h 15m, Global MVP 4h 35m)
 * - Billable: 16h 40m | Non-billable: 5h 30m
 */
function buildCreativeStudioSeedPlan(today, timeZone) {
    const week = getWeekRange(today, 0, "monday");
    const weekDays = [];

    for (let offset = 0; offset < 7; offset += 1) {
        const day = addDays(week.from, offset);

        if (day !== today) {
            weekDays.push(day);
        }
    }

    const [dayA, dayB, dayC, dayD] = weekDays;

    return [
        {
            day: today,
            hour: "09:00",
            projectId: "project-101",
            taskId: "task-102",
            durationSeconds: 8100,
            isBillable: true,
            note: "Design Dashboard UI"
        },
        {
            day: today,
            hour: "11:45",
            projectId: "project-102",
            taskId: "task-104",
            durationSeconds: 5400,
            isBillable: false,
            note: "API Integration"
        },
        {
            day: today,
            hour: "14:00",
            projectId: "project-103",
            taskId: "task-105",
            durationSeconds: 3000,
            isBillable: true,
            note: "Fix Responsive Issues"
        },
        {
            day: dayD,
            hour: "10:00",
            projectId: "project-103",
            taskId: "task-105",
            durationSeconds: 6300,
            isBillable: true,
            note: "Fix Responsive Issues"
        },
        {
            day: dayD,
            hour: "14:30",
            projectId: "project-101",
            taskId: "task-103",
            durationSeconds: 7200,
            isBillable: true,
            note: "Update Components"
        },
        {
            day: dayC,
            hour: "09:30",
            projectId: "project-102",
            taskId: "task-104",
            durationSeconds: 13500,
            isBillable: true,
            note: "API Integration"
        },
        {
            day: dayC,
            hour: "15:00",
            projectId: "project-103",
            taskId: "task-105",
            durationSeconds: 7200,
            isBillable: false,
            note: "Fix Responsive Issues"
        },
        {
            day: dayB,
            hour: "09:00",
            projectId: "project-101",
            taskId: "task-101",
            durationSeconds: 14700,
            isBillable: true,
            note: "Finalize dashboard responsive layout"
        },
        {
            day: dayB,
            hour: "14:00",
            projectId: "project-102",
            taskId: "task-104",
            durationSeconds: 7200,
            isBillable: true,
            note: "API Integration"
        },
        {
            day: dayA,
            hour: "10:00",
            projectId: "project-101",
            taskId: "task-103",
            durationSeconds: 7200,
            isBillable: false,
            note: "Update Components"
        }
    ].map((item) => {
        const start = zonedTimeToDate(item.day, item.hour, timeZone);
        const end = new Date(start.getTime() + item.durationSeconds * 1000);

        return {
            projectId: item.projectId,
            taskId: item.taskId,
            startedAt: start.toISOString(),
            endedAt: end.toISOString(),
            durationSeconds: item.durationSeconds,
            isBillable: item.isBillable,
            note: item.note
        };
    });
}


/** Returns { ok: true, created } or { ok: false, reason }. */
export function loadDemoEntries(context) {
    const timeZone = resolveTimeZone(context.preferences);
    const today = todayKey(timeZone);
    const tasks = getTasks(context.workspaceId);

    if (tasks.length === 0) {
        return { ok: false, reason: "no-tasks" };
    }

    let created = 0;

    if (context.workspaceId === "workspace-my-creative-studio") {
        const plan = buildCreativeStudioSeedPlan(today, timeZone);

        plan.forEach((entry) => {
            const result = addTimeEntry({
                workspaceId: context.workspaceId,
                projectId: entry.projectId,
                taskId: entry.taskId,
                memberId: context.memberId,
                startedAt: entry.startedAt,
                endedAt: entry.endedAt,
                durationSeconds: entry.durationSeconds,
                isBillable: entry.isBillable,
                note: entry.note
            });

            if (result.ok) {
                created += 1;
            }
        });

        store.set(seedFlagKey(context.workspaceId, context.memberId), true);

        return { ok: true, created };
    }

    const assignedTasks = tasks.filter((task) => task.assigneeIds.includes(context.memberId));
    const sourceTasks = assignedTasks.length > 0 ? assignedTasks : tasks;

    for (let back = DAYS_BACK - 1; back >= 0; back -= 1) {
        const day = addDays(today, -back);
        const entriesThatDay = back % 4 === 3 ? 0 : (back % 2) + 1;

        for (let index = 0; index < entriesThatDay; index += 1) {
            const task = sourceTasks[(back + index) % sourceTasks.length];
            const durationSeconds = DURATIONS[(back * 2 + index) % DURATIONS.length];
            const hour = String(9 + index * 3).padStart(2, "0");
            const start = zonedTimeToDate(day, `${hour}:00`, timeZone);
            const end = new Date(start.getTime() + durationSeconds * 1000);

            const result = addTimeEntry({
                workspaceId: context.workspaceId,
                projectId: task.projectId,
                taskId: task.id,
                memberId: context.memberId,
                startedAt: start.toISOString(),
                endedAt: end.toISOString(),
                durationSeconds,
                isBillable: (back + index) % 3 !== 0,
                note: "Demo entry"
            });

            if (result.ok) {
                created += 1;
            }
        }
    }

    store.set(seedFlagKey(context.workspaceId, context.memberId), true);

    return { ok: true, created };
}


/** Seeds initial demo entries once per workspace+member if storage has never been initialized. */
export function ensureDemoEntriesSeeded(context) {
    if (!context || !context.workspaceId || !context.memberId) {
        return;
    }

    const flag = seedFlagKey(context.workspaceId, context.memberId);

    if (store.get(flag)) {
        return;
    }

    const existing = listTimeEntries({
        workspaceId: context.workspaceId,
        memberId: context.memberId
    });

    if (existing.length > 0) {
        store.set(flag, true);

        return;
    }

    loadDemoEntries(context);
}


/** Clears all entries for the active member in a workspace so first-use zero state can be tested. */
export function clearMemberEntries(context) {
    if (!context || !context.workspaceId || !context.memberId) {
        return 0;
    }

    store.set(seedFlagKey(context.workspaceId, context.memberId), true);

    const existing = listTimeEntries({
        workspaceId: context.workspaceId,
        memberId: context.memberId
    });

    existing.forEach((entry) => {
        deleteTimeEntry(context.workspaceId, entry.id);
    });

    return existing.length;
}
