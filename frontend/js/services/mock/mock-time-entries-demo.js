/* ========================================
   MOCK TIME ENTRIES DEMO LOADER

   Creates sample entries for the signed-in member, only when
   the person presses "Load demo entries". They are saved through
   the same service as real entries (so every page and report
   agrees) and carry the note "Demo entry".
======================================== */

import { addDays, resolveTimeZone, todayKey, zonedTimeToDate } from "../../modules/dates/date-utils.js";
import { getTasks } from "./mock-planning-seed.js";
import { addTimeEntry } from "./mock-time-entries-service.js";


const DURATIONS = [3600, 5400, 1800, 7200, 2700];
const DAYS_BACK = 14;


/** Returns { ok: true, created } or { ok: false, reason }. */
export function loadDemoEntries(context) {
    const timeZone = resolveTimeZone(context.preferences);
    const tasks = getTasks(context.workspaceId).filter((task) => task.assigneeIds.includes(context.memberId));

    if (tasks.length === 0) {
        return { ok: false, reason: "no-tasks" };
    }

    const today = todayKey(timeZone);
    let created = 0;

    for (let back = DAYS_BACK - 1; back >= 0; back -= 1) {
        const day = addDays(today, -back);
        const entriesThatDay = back % 4 === 3 ? 0 : (back % 2) + 1;

        for (let index = 0; index < entriesThatDay; index += 1) {
            const task = tasks[(back + index) % tasks.length];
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

    return { ok: true, created };
}