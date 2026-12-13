/* Live data for pages/app/tasks/comments.html (js/pages/tasks/comments.js). */

import * as data from "./api-task-data.js";
import { call } from "../../api/client.js";
import { initials } from "./api-ahmed-data.js";
import { resolveTaskId } from "./tasks-checklists-live.js";
import { shortKey } from "./tasks-details-live.js";

const UI_STATUS = { Todo: "To Do", InProgress: "In Progress", InReview: "In Review", Done: "Done", Cancelled: "Cancelled" };
const AVATARS = ["avatar-as", "avatar-mk", "avatar-rk"];

const stamp = (iso) => {
    const when = new Date(iso);

    return `${when.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })} at ${when.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}`;
};

export const toComment = (taskId) => (dto) => ({
    id: dto.id,
    taskId,
    authorId: dto.author.id,
    body: dto.body,
    createdAt: stamp(dto.createdAt),
    timestampMs: Date.parse(dto.createdAt),
    updatedAt: dto.editedAt ? stamp(dto.editedAt) : null,
    attachments: [],
    replies: []
});

const toActivity = (dto) => ({ id: dto.id, time: stamp(dto.createdAt), actor: dto.actor?.fullName ?? "System", action: dto.summary.charAt(0).toLowerCase() + dto.summary.slice(1) });

export async function loadCommentsState() {
    const context = await data.getContext();
    const taskId = await resolveTaskId();

    if (!taskId) {
        return null;
    }

    const [dto, comments, activity] = await Promise.all([data.fetchTask(taskId), data.fetchComments(taskId), data.fetchTaskActivity(taskId)]);
    const projectMembers = await call((api) => api.projects.members(dto.projectId)).catch(() => []);
    const me = context.members.find((member) => member.id === context.userId);
    const people = new Map();

    projectMembers.forEach((member) => people.set(member.userId, member.fullName));
    comments.forEach((comment) => people.set(comment.author.id, comment.author.fullName));
    people.set(context.userId, me?.name ?? "Me");

    const team = [...people].map(([id, name], index) => ({ id, name, initials: initials(name), avatarClass: AVATARS[index % AVATARS.length], role: id === context.userId ? "You" : "Team member" }));

    return {
        currentUser: { id: context.userId, name: me?.name ?? "Me", initials: me?.initials ?? "ME", avatarClass: "avatar-mr", role: "You" },
        team,
        workspace: context.workspace,
        task: { id: dto.id, key: shortKey(dto.id), title: dto.title, status: UI_STATUS[dto.status] ?? "To Do", priority: dto.priority, projectId: dto.projectId, projectName: dto.projectName, dueLabel: dto.dueDate ? new Date(`${dto.dueDate}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "No due date" },
        store: { taskId: dto.id, comments: comments.map(toComment(dto.id)), activity: activity.map(toActivity) }
    };
}

export async function reload(taskId) {
    const [comments, activity] = await Promise.all([data.fetchComments(taskId), data.fetchTaskActivity(taskId)]);

    return { comments: comments.map(toComment(taskId)), activity: activity.map(toActivity) };
}

export const live = {
    add: (taskId, body) => data.addComment(taskId, body),
    edit: (commentId, body) => data.editComment(commentId, body),
    remove: (commentId) => data.deleteComment(commentId)
};

/** The page's static header still shows the demo task. Paint the real one. */
export function paintTaskStrip(task) {
    const strip = document.querySelector(".task-meta-strip");

    document.title = `TaskFlow — Task Comments | ${task.key}`;
    strip.querySelector(".task-id-pill span").textContent = task.key;
    strip.querySelector(".task-strip-title").textContent = task.title;
    strip.querySelector(".status-pill-review span:last-child").textContent = task.status;
    strip.querySelector(".meta-inline-item span").textContent = task.projectName;
    strip.querySelector(".priority-pill-high span").textContent = task.priority;
    strip.querySelectorAll(".meta-inline-item")[1].querySelector("span").textContent = `Due ${task.dueLabel}`;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];

    while (walker.nextNode()) {
        nodes.push(walker.currentNode);
    }

    nodes.filter((node) => node.nodeValue.includes("TASK-128")).forEach((node) => { node.nodeValue = node.nodeValue.replaceAll("TASK-128", task.key); });

    const crumb = document.querySelector('[data-breadcrumb="Restaurant Website"]');

    if (crumb) {
        crumb.textContent = task.projectName;
    }
}
