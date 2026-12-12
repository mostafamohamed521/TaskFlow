/* Live data for pages/app/tasks/details.html (js/pages/tasks/details.js). */

import * as data from "./api-task-data.js";
import { parseEstimateMinutes } from "./tasks-create-live.js";
import { call } from "../../api/client.js";
import { initials } from "./api-ahmed-data.js";

const UI_STATUS = { Todo: "To Do", InProgress: "In Progress", InReview: "In Review", Done: "Done", Cancelled: "Cancelled" };
const BADGE = { fig: "badge-fig", zip: "badge-zip" };

export const shortKey = (id) => `TASK-${String(id).replace(/-/g, "").slice(0, 6).toUpperCase()}`;

const shortDate = (iso) => {
    if (!iso) {
        return "Not set";
    }

    const [year, month, day] = String(iso).slice(0, 10).split("-").map(Number);

    return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month - 1]} ${day}, ${year}`;
};

const stamp = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "");

const sizeLabel = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

const effortLabel = (minutes) => {
    if (!minutes) {
        return "Not set";
    }

    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    return [hours ? `${hours}h` : "", rest ? `${rest}m` : ""].filter(Boolean).join(" ");
};

export const toComment = (dto) => ({
    id: dto.id,
    author: dto.author.fullName,
    initials: initials(dto.author.fullName),
    avatarClass: "avatar-mr",
    timestamp: `${stamp(dto.createdAt)}${dto.editedAt ? " (edited)" : ""}`,
    text: dto.body,
    replies: []
});

export const toAttachment = (dto) => {
    const extension = (dto.originalName.split(".").pop() ?? "file").toLowerCase();

    return {
        id: dto.id,
        name: dto.originalName,
        kindBadge: extension.slice(0, 4).toUpperCase(),
        badgeClass: BADGE[extension] ?? "badge-pdf",
        meta: `${dto.contentType} • ${sizeLabel(dto.size)}`,
        summary: `Uploaded by ${dto.uploadedBy.fullName} on ${stamp(dto.createdAt)}.`
    };
};

export const toActivity = (dto) => ({ id: dto.id, title: dto.summary.charAt(0).toUpperCase() + dto.summary.slice(1), meta: `by ${dto.actor?.fullName ?? "System"} • ${stamp(dto.createdAt)}` });

const toChecklist = (items) => items.slice().sort((a, b) => a.position - b.position).map((item) => ({ id: item.id, text: item.title, completed: item.isCompleted }));

const relatedFrom = (dto) => [
    ...dto.dependsOn.map((item) => ({ id: shortKey(item.taskId), taskId: item.taskId, title: `Depends on: ${item.title}`, badge: UI_STATUS[item.status], badgeClass: item.status === "Done" ? "status-done" : "status-in-progress" })),
    ...dto.blocks.map((item) => ({ id: shortKey(item.taskId), taskId: item.taskId, title: `Blocks: ${item.title}`, badge: UI_STATUS[item.status], badgeClass: item.status === "Done" ? "status-done" : "status-in-progress" }))
];

export function toDetailTask(dto, extras = {}) {
    return {
        id: shortKey(dto.id),
        apiId: dto.id,
        projectId: dto.projectId,
        project: dto.projectName,
        rowVersion: dto.rowVersion,
        status: UI_STATUS[dto.status] ?? "To Do",
        priority: dto.priority,
        title: dto.title,
        subtitle: "",
        description: dto.description ?? "",
        assigneeNames: dto.assignees.map((person) => person.fullName),
        assigneeIds: dto.assignees.map((person) => person.id),
        startDateIso: dto.startDate ?? "",
        startDateLabel: shortDate(dto.startDate),
        dueDateIso: dto.dueDate ?? "",
        dueDateLabel: shortDate(dto.dueDate),
        labels: [],
        estimatedEffort: effortLabel(dto.estimateMinutes),
        isArchived: dto.isArchived,
        canEdit: dto.canEdit !== false,
        checklist: toChecklist(dto.checklist),
        relatedTasks: relatedFrom(dto),
        comments: extras.comments ?? [],
        attachments: extras.attachments ?? [],
        activity: extras.activity ?? []
    };
}

export async function loadDetails() {
    const context = await data.getContext();
    const requested = new URLSearchParams(location.search).get("task");
    let taskId = requested;

    if (!taskId) {
        const mine = await data.fetchMyTasks({ includeCompleted: true });
        taskId = mine[0]?.id ?? null;
    }

    if (!taskId) {
        return { task: null, members: [], userId: context.userId };
    }

    const [dto, comments, attachments, activity] = await Promise.all([
        data.fetchTask(taskId),
        data.fetchComments(taskId),
        data.fetchAttachments(taskId),
        data.fetchTaskActivity(taskId)
    ]);

    const projectMembers = await call((api) => api.projects.members(dto.projectId)).catch(() => []);

    return {
        userId: context.userId,
        members: projectMembers.map((member) => ({ id: member.userId, name: member.fullName, initials: initials(member.fullName), avatarClass: "avatar-mr" })),
        task: toDetailTask(dto, { comments: comments.map(toComment).reverse(), attachments: attachments.map(toAttachment), activity: activity.map(toActivity) })
    };
}

/** Reload one slice after a write so the page shows what the server stored. */
export async function reloadSlice(task, slice) {
    const id = task.apiId;

    if (slice === "task") {
        const dto = await data.fetchTask(id);
        const fresh = toDetailTask(dto, { comments: task.comments, attachments: task.attachments, activity: task.activity });

        Object.assign(task, fresh);
    } else if (slice === "comments") {
        task.comments = (await data.fetchComments(id)).map(toComment).reverse();
    } else if (slice === "attachments") {
        task.attachments = (await data.fetchAttachments(id)).map(toAttachment);
    } else if (slice === "checklist") {
        task.checklist = toChecklist((await data.fetchTask(id)).checklist);
    }

    task.activity = (await data.fetchTaskActivity(id)).map(toActivity);
}

export const live = {
    async save(task, { title, status, priority, startDate, dueDate, description, assigneeIds }) {
        await data.updateTask(task.apiId, { title, status, priority, startDate, dueDate, description });
        await data.setAssignees(task.apiId, assigneeIds);
    },
    archive: (task) => data.archiveTask(task.apiId),
    restore: (task) => data.restoreTask(task.apiId),
    addChecklist: (task, title) => data.addChecklistItem(task.apiId, title, task.checklist.length),
    setChecklist: (task, itemId, isCompleted) => data.setChecklistItem(task.apiId, itemId, { isCompleted }),
    addComment: (task, body) => data.addComment(task.apiId, body),
    upload: (task, file) => data.uploadAttachment(task.apiId, file),
    async download(attachmentId) {
        const { blob, fileName } = await data.downloadAttachment(attachmentId);
        const url = URL.createObjectURL(blob);
        const link = Object.assign(document.createElement("a"), { href: url, download: fileName ?? "attachment" });

        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
    parseEstimateMinutes
};
