/* Live data for pages/app/dashboard/index.html (js/pages/app/overview.js). */

import * as data from "./api-task-data.js";
import { call } from "../../api/client.js";

const isoDay = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const addDays = (date, count) => { const next = new Date(date); next.setDate(next.getDate() + count); return next; };
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const today = () => startOfDay(new Date());

export function rangeDates(range) {
    const end = today();
    const start = range === "last7" ? addDays(end, -6) : new Date(end.getFullYear(), end.getMonth(), 1);

    return { start, end };
}

const UI_STATUS = { Todo: "todo", InProgress: "progress", InReview: "progress", Done: "done", Cancelled: "done" };

const series = (chart, name) => chart.series.find((entry) => entry.name === name)?.data ?? chart.series[0]?.data ?? [];
const at = (chart, label) => series(chart, "Tasks")[chart.labels.indexOf(label)] ?? 0;

export function dueLabel(key) {
    if (!key) {
        return "No date";
    }

    const [year, month, day] = key.split("-").map(Number);
    const diff = Math.round((new Date(year, month - 1, day) - today()) / 86400000);

    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    if (diff === -1) return "Yesterday";

    return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export async function loadDashboard({ range, progressPeriod, days }) {
    const context = await data.getContext();

    if (!context.workspace) {
        throw new Error("Create a workspace first to see the dashboard.");
    }

    const workspaceId = context.workspace.id;
    const dates = rangeDates(range);
    const progressFrom = progressPeriod === "month" ? new Date(today().getFullYear(), today().getMonth(), 1) : addDays(today(), -6);
    const chartFrom = addDays(today(), -(days - 1));

    const [summary, progressReport, productivity, projects, overview] = await Promise.all([
        call((api) => api.reports.dashboard({ workspaceId, from: isoDay(dates.start), to: isoDay(dates.end) })),
        call((api) => api.reports.dashboard({ workspaceId, from: isoDay(progressFrom), to: isoDay(today()) })),
        call((api) => api.reports.productivity({ workspaceId, from: isoDay(chartFrom), to: isoDay(today()) })),
        call((api) => api.reports.projects({ workspaceId, pageSize: 20 })),
        call((api) => api.reports.overview(workspaceId))
    ]);

    const status = (report, key) => at(report.tasksByStatus, key);
    const done = status(progressReport, "Done");
    const progress = status(progressReport, "InProgress");
    const notStarted = status(progressReport, "Todo") + status(progressReport, "InReview");
    const total = done + progress + notStarted;
    const share = (value) => (total ? Math.round((value * 100) / total) : 0);

    return {
        dates,
        /* The API has no previous-period comparison, so no delta is shown. */
        stats: {
            total: { value: summary.totalTasks, delta: null },
            inProgress: { value: status(summary, "InProgress"), delta: null },
            completed: { value: summary.completedTasks, delta: null },
            overdue: { value: summary.overdueTasks, delta: null }
        },
        progress: { completed: done, inProgress: progress, notStarted, percent: share(done), shares: [share(done), share(progress), share(notStarted)] },
        projects: projects.projects.items.map((project) => ({ id: project.projectId, name: project.name, percent: project.progressPercent })),
        tasks: overview.upcomingTasks.map((task) => ({ id: task.id, title: task.title, status: UI_STATUS[task.status] ?? "todo", due: task.dueDate ?? null })),
        productivity: productivity.completedVsCreatedPerDay.labels.map((label, index) => {
            const [year, month, day] = label.split("-").map(Number);

            return { date: new Date(year, month - 1, day), value: series(productivity.completedVsCreatedPerDay, "Completed")[index] ?? 0 };
        })
    };
}

export const completeTask = (id, isDone) => data.setTaskStatus(id, isDone ? "Done" : "Todo");
