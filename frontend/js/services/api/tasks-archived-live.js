/* Live data for pages/app/tasks/archived.html (js/pages/tasks/archived.js + modules/task-store.js). */

import * as data from "./api-task-data.js";
import { initials } from "./api-ahmed-data.js";
import { shortKey } from "./tasks-details-live.js";

const UI_STATUS = { Todo: "To Do", InProgress: "In Progress", InReview: "In Review", Done: "Done", Cancelled: "Cancelled" };
const ROLE = { Owner: "owner", Admin: "owner", Member: "member", Viewer: "viewer" };

const shortDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const fullDate = (iso) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

/** The API stores no "archived by" and no date buckets. Both are shown as unknown rather than invented. */
export function toArchivedTask(summary, detail) {
    const archivedAt = detail?.archivedAt ?? summary.updatedAt;
    const assignee = summary.assignees[0];

    return {
        id: summary.id,
        key: shortKey(summary.id),
        projectId: summary.projectId,
        title: summary.title,
        project: summary.projectName,
        columnName: detail?.columnName ?? UI_STATUS[summary.status],
        previousStatus: UI_STATUS[summary.status] ?? "To Do",
        archivedBy: "—",
        archivedByInitials: "—",
        archivedByAvatarClass: "avatar-mr",
        archivedDateShort: shortDate(archivedAt),
        archivedDateFull: fullDate(archivedAt),
        archivedTimestamp: Date.parse(archivedAt),
        dateBucket: "all",
        priority: summary.priority,
        assignee: assignee ? assignee.fullName : "Unassigned",
        estimatedMinutes: detail?.estimateMinutes ?? 0,
        loggedMinutes: Math.round((detail?.trackedSeconds ?? 0) / 60),
        labels: [],
        description: detail?.description || "No description.",
        checklist: (detail?.checklist ?? []).slice().sort((a, b) => a.position - b.position).map((item) => ({ label: item.title, done: item.isCompleted }))
    };
}

export async function loadArchived() {
    const context = await data.getContext();
    const summaries = await data.fetchProjectTasks(context.projects.map((project) => project.id), { archived: true });
    const details = await Promise.all(summaries.map((summary) => data.fetchTask(summary.id).catch(() => null)));
    const me = context.members.find((member) => member.id === context.userId);

    return {
        tasks: summaries.map((summary, index) => toArchivedTask(summary, details[index])),
        role: ROLE[me?.role] ?? "member",
        workspace: context.workspace,
        initials: initials(me?.name ?? "")
    };
}

export const live = {
    async restore(ids) {
        for (const id of ids) {
            await data.restoreTask(id);
        }
    },
    async remove(ids) {
        for (const id of ids) {
            await data.deleteTask(id);
        }
    }
};
