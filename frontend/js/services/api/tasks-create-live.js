/* Live data for pages/app/tasks/create.html (js/pages/tasks/create.js). */

import { call } from "../../api/client.js";
import * as data from "./api-task-data.js";

const TONES = ["sage", "lavender"];

const dateLabel = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "No deadline");

/** "6h", "90m", "1h 30m", "2d" (one day = 8 working hours), "1.5h" -> minutes. Null when blank or unreadable. */
export function parseEstimateMinutes(text) {
    const source = String(text ?? "").trim().toLowerCase().replace("½", "0.5");

    if (!source) {
        return null;
    }

    let total = 0;
    let matched = false;

    for (const [, amount, unit] of source.matchAll(/(\d+(?:\.\d+)?)\s*(d|h|m)/g)) {
        matched = true;
        total += Number(amount) * { d: 480, h: 60, m: 1 }[unit];
    }

    if (!matched && /^\d+(\.\d+)?$/.test(source)) {
        return Math.round(Number(source) * 60);
    }

    return matched ? Math.round(total) : null;
}

/** Projects of the active workspace, each with its members and deadline. */
export async function loadCreateData() {
    const context = await data.getContext();

    const projects = await Promise.all(context.projects.map(async (summary) => {
        const [project, members] = await Promise.all([
            call((api) => api.projects.get(summary.id)),
            call((api) => api.projects.members(summary.id)).catch(() => [])
        ]);

        return {
            id: project.id,
            name: project.name,
            description: project.description ?? "",
            dueDateLabel: dateLabel(project.dueDate),
            dueDateIso: project.dueDate ?? "",
            memberIds: members.map((member) => member.userId)
        };
    }));

    const people = new Map();

    for (const project of projects) {
        project.memberIds.forEach((id) => {
            const member = context.members.find((item) => item.id === id);
            if (member && !people.has(id)) {
                people.set(id, { id, name: member.name, initials: member.initials, tone: TONES[people.size % 2], avatarClass: "" });
            }
        });
    }

    return { userId: context.userId, projects, members: [...people.values()] };
}

export async function createLiveTask(form) {
    return data.createTask(form.projectId, {
        title: form.title,
        description: form.description,
        priority: form.priority,
        status: form.status,
        startDate: form.startDate,
        dueDate: form.dueDate,
        estimateMinutes: parseEstimateMinutes(form.estimateText),
        assigneeIds: form.assigneeIds,
        checklist: form.checklist.map((item) => item.title)
    });
}
