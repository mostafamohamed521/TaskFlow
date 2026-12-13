/* Live data for pages/app/tasks/activity.html (js/pages/tasks/activity.js). */

import * as data from "./api-task-data.js";
import { initials } from "./api-ahmed-data.js";
import { resolveTaskId } from "./tasks-checklists-live.js";
import { shortKey } from "./tasks-details-live.js";

const UI_STATUS = { Todo: "To Do", InProgress: "In Progress", InReview: "In Review", Done: "Done", Cancelled: "Cancelled" };
const COLORS = ["#2D6A4F", "#123B31", "#334155", "#C96F4A", "#6B4E9B", "#8A6D1F"];

/** Backend activity types (ActivityTypes.cs) -> the page's event types. Everything else is "other". */
const EVENT_TYPE = {
    "task.created": "task_created",
    "task.status_changed": "status_changed",
    "task.comment_added": "comment_added",
    "task.checklist_changed": "checklist_completed",
    "task.assigned": "assignees_updated",
    "task.unassigned": "assignees_updated",
    "task.attachment_added": "attachment_uploaded",
    "task.updated": "priority_changed"
};

const dateLabel = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const dayLabel = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Not set");
const timeLabel = (iso) => `${dateLabel(iso)} at ${new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function parseDetails(json) {
    try {
        return json ? JSON.parse(json) : null;
    } catch {
        return null;
    }
}

export function toEvent(taskId, dto) {
    const type = EVENT_TYPE[dto.actionType] ?? "other";
    const details = parseDetails(dto.detailsJson);
    const isStatus = dto.actionType === "task.status_changed" && details?.from;

    return {
        id: dto.id,
        taskId,
        type,
        actorId: dto.actor?.id ?? "system",
        dateKey: dto.createdAt.slice(0, 10),
        dateLabel: dateLabel(dto.createdAt),
        timeLabel: timeLabel(dto.createdAt),
        actionLabel: sentence(dto.summary),
        summary: "",
        before: isStatus ? (UI_STATUS[details.from] ?? details.from) : "—",
        after: isStatus ? (UI_STATUS[details.to] ?? details.to) : sentence(dto.summary),
        diffStyle: isStatus ? "review" : "none"
    };
}

function toTask(dto, actors) {
    dto.assignees.forEach((person) => actors.set(person.id, person.fullName));

    return {
        id: dto.id,
        projectId: dto.projectId,
        key: shortKey(dto.id),
        title: dto.title,
        projectName: dto.projectName,
        status: UI_STATUS[dto.status] ?? "To Do",
        priority: dto.priority,
        dueDate: dayLabel(dto.dueDate),
        startDate: dayLabel(dto.startDate),
        assigneeIds: dto.assignees.map((person) => person.id)
    };
}

export async function loadActivityState() {
    const taskId = await resolveTaskId();

    if (!taskId) {
        return null;
    }

    const actors = new Map();
    const [dto, activity, mine] = await Promise.all([data.fetchTask(taskId), data.fetchTaskActivity(taskId), data.fetchMyTasks({ includeCompleted: true })]);
    const tasks = { [dto.id]: toTask(dto, actors) };

    for (const item of mine.slice(0, 40)) {
        if (!tasks[item.id]) {
            tasks[item.id] = { id: item.id, projectId: item.projectId, key: shortKey(item.id), title: item.title, projectName: item.projectName, status: UI_STATUS[item.status] ?? "To Do", priority: item.priority, dueDate: dayLabel(item.dueDate), startDate: dayLabel(item.startDate), assigneeIds: item.assignees.map((person) => person.id) };
            item.assignees.forEach((person) => actors.set(person.id, person.fullName));
        }
    }

    activity.forEach((entry) => entry.actor && actors.set(entry.actor.id, entry.actor.fullName));

    const people = Object.fromEntries([...actors].map(([id, name], index) => [id, { name, initials: initials(name), color: COLORS[index % COLORS.length] }]));

    return { activeTaskId: dto.id, tasks, events: activity.map((entry) => toEvent(dto.id, entry)), actors: people };
}

export async function loadEvents(taskId) {
    const [dto, activity] = await Promise.all([data.fetchTask(taskId), data.fetchTaskActivity(taskId)]);

    return { task: toTask(dto, new Map()), events: activity.map((entry) => toEvent(taskId, entry)), actors: activity.filter((entry) => entry.actor).map((entry) => entry.actor) };
}
