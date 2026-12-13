/* Developer helper: fills the signed-in workspace with example data through the real API (nothing is written to the database directly). */

import { call, isApiMode } from "../js/api/client.js";
import { getSession } from "../js/services/auth-service.js";

const logBox = document.getElementById("log");
const button = document.getElementById("run");
const log = (line) => { logBox.textContent += `\n${line}`; };

const dayKey = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

async function allPages(fetchPage) {
    const items = [];

    for (let page = 1; page <= 20; page += 1) {
        const result = await fetchPage({ page, pageSize: 100 });

        items.push(...result.items);

        if (items.length >= result.totalCount || result.items.length === 0) break;
    }

    return items;
}

/* [title, status, priority, startOffsetDays, dueOffsetDays, assignee (index into the helper list, -1 = nobody), estimateMinutes, checklist[]] */
const PROJECTS = [
    {
        name: "Mobile App Launch", description: "Ship the first public version of the mobile app.", status: "Active", priority: "High", start: -20, due: 25,
        tasks: [
            ["Define app store listing", "Done", "Medium", -20, -12, 0, 120, []],
            ["Design onboarding screens", "Done", "High", -18, -8, 1, 360, ["Welcome screen", "Permissions screen", "Tour"]],
            ["Build login and sign-up", "InReview", "High", -12, -1, 1, 480, ["Email sign-in", "Password reset"]],
            ["Push notification service", "InProgress", "High", -6, 5, 0, 600, ["Pick provider", "Server integration", "Device tokens"]],
            ["Offline mode for task list", "InProgress", "Medium", -4, 9, 1, 720, []],
            ["Accessibility review", "Todo", "Medium", 1, 12, -1, 240, ["Screen reader pass", "Contrast pass"]],
            ["Beta test with 20 users", "Todo", "Urgent", 6, 16, 0, 480, []],
            ["Fix crash on Android 12", "Todo", "Urgent", -2, -1, 1, 180, []],
            ["Prepare release notes", "Todo", "Low", 18, 24, -1, 60, []]
        ],
        dependencies: [[2, 1], [3, 2], [6, 3]]
    },
    {
        name: "Marketing Campaign Q1", description: "Plan and run the Q1 launch campaign.", status: "Active", priority: "Medium", start: -10, due: 40,
        tasks: [
            ["Audience research", "Done", "Medium", -10, -4, 0, 240, []],
            ["Write campaign brief", "Done", "High", -8, -3, 0, 180, ["Goals", "Budget", "Timeline"]],
            ["Produce launch video", "InProgress", "High", -3, 14, 1, 960, ["Script", "Shoot", "Edit"]],
            ["Landing page copy", "InProgress", "Medium", -2, 6, 0, 300, []],
            ["Email sequence (5 mails)", "Todo", "Medium", 4, 18, -1, 420, []],
            ["Social media calendar", "Todo", "Low", 2, 10, 1, 180, []],
            ["Measure campaign results", "Todo", "Medium", 30, 40, -1, 240, []]
        ],
        dependencies: [[2, 1], [4, 3]]
    },
    {
        name: "Internal Tools", description: "Small improvements to the team's own tooling.", status: "Planning", priority: "Low", start: 5, due: 60,
        tasks: [
            ["Collect tool requests from the team", "InProgress", "Low", -1, 7, 0, 90, []],
            ["Automate weekly report", "Todo", "Medium", 8, 25, 1, 480, []],
            ["Set up shared password manager", "Todo", "High", 10, 20, -1, 120, []],
            ["Retire the old spreadsheet tracker", "Todo", "Low", 30, 55, -1, 60, []]
        ],
        dependencies: []
    }
];

const COMMENTS = [
    "Looks good to me, let's move forward.",
    "Blocked until we get the final assets. I'll follow up today.",
    "Updated the estimate after talking to the team.",
    "Can someone review this before Thursday?"
];

const EVENTS = [
    ["Sprint planning", 1, 10, 11, "Meeting room 1"],
    ["Design review", 2, 13, 14, "Online"],
    ["Client call", 3, 15, 16, "Online"],
    ["Release checkpoint", 7, 11, 12, "Meeting room 2"],
    ["Team retro", 9, 14, 15, "Meeting room 1"]
];

async function run() {
    const session = getSession();

    if (!isApiMode() || !session?.workspaceId) {
        log("You are not signed in to a workspace. Sign in at ../pages/auth/login.html (on localhost) and reload this page.");
        return;
    }

    const workspaceId = session.workspaceId;

    log(`Workspace: ${session.workspace ?? workspaceId}`);

    const members = await allPages((paging) => call((api) => api.workspaces.members(workspaceId, paging)));
    const me = members.find((m) => m.userId === session.userId) ?? members[0];
    const others = members.filter((m) => m.userId !== me.userId && m.role !== "Viewer");
    const people = [me, others[0] ?? me];
    const existing = await allPages((paging) => call((api) => api.projects.list(workspaceId, { ...paging, archived: false })));
    const createdProjects = [];

    log(`People available for assignment: ${people.map((p) => p.fullName).join(", ")}`);

    for (const spec of PROJECTS) {
        let project = existing.find((p) => p.name === spec.name);

        if (project) {
            log(`Skipped "${spec.name}" (already exists).`);
            continue;
        }

        project = await call((api) => api.projects.create(workspaceId, {
            name: spec.name, description: spec.description, status: spec.status, priority: spec.priority, visibility: "Workspace",
            startDate: dayKey(spec.start), dueDate: dayKey(spec.due), memberIds: others.map((m) => m.userId)
        }));
        log(`Created project "${spec.name}".`);

        const tasks = [];

        for (const [title, status, priority, start, due, who, estimate, checklist] of spec.tasks) {
            const task = await call((api) => api.tasks.create(project.id, {
                title, description: `${title} - sample task.`, priority, status, startDate: dayKey(start), dueDate: dayKey(due),
                estimateMinutes: estimate, assigneeIds: who >= 0 ? [people[who].userId] : []
            }));

            for (const [index, item] of checklist.entries()) {
                const added = await call((api) => api.tasks.addChecklistItem(task.id, item, index));

                if (status === "Done" || (status === "InReview" && index === 0)) await call((api) => api.tasks.toggleChecklistItem(task.id, added.id, true));
            }

            tasks.push(task);
        }

        log(`  ${tasks.length} tasks added.`);

        for (const [index, comment] of COMMENTS.entries()) {
            if (tasks[index]) await call((api) => api.tasks.addComment(tasks[index].id, comment));
        }

        for (const [taskIndex, dependsOnIndex] of spec.dependencies) {
            try {
                await call((api) => api.gantt.addDependency(tasks[taskIndex].id, tasks[dependsOnIndex].id));
            } catch (error) {
                log(`  (dependency skipped: ${error.message})`);
            }
        }

        createdProjects.push({ project, tasks });
    }

    /* Time entries: the last 14 days, 1-4 hours each, on the new projects' tasks (or on existing projects if none were added). */
    const targets = createdProjects.length ? createdProjects : [];
    let entries = 0;

    for (const { project, tasks } of targets) {
        for (let day = 1; day <= 14; day += 1) {
            const weekday = new Date(Date.now() - day * 86400000).getDay();

            if (weekday === 5 || weekday === 6 || (day + project.name.length) % 3 === 0) continue;

            const task = tasks[day % tasks.length];
            const hours = 1 + ((day + project.name.length) % 4);
            const start = new Date(Date.now() - day * 86400000);

            start.setHours(9, 0, 0, 0);

            await call((api) => api.time.createEntry({
                projectId: project.id, taskId: task.id, startedAt: start.toISOString(), endedAt: new Date(start.getTime() + hours * 3600000).toISOString(),
                description: `Work on: ${task.title}`, isBillable: project.name !== "Internal Tools"
            }));
            entries += 1;
        }
    }

    log(`Time entries added: ${entries}.`);

    if (createdProjects.length) {
        const firstProject = createdProjects[0].project;

        for (const [title, dayOffset, startHour, endHour, location] of EVENTS) {
            const day = new Date(Date.now() + dayOffset * 86400000);
            const at = (hour) => { const d = new Date(day); d.setHours(hour, 0, 0, 0); return d.toISOString(); };

            await call((api) => api.calendar.createEvent({
                workspaceId, projectId: firstProject.id, title, description: "Sample event.", location,
                startAt: at(startHour), endAt: at(endHour), allDay: false, visibility: "Workspace"
            }));
        }

        log(`Calendar events added: ${EVENTS.length}.`);
    }

    log("\nDone. Open the Projects, Tasks, Kanban, Calendar, Gantt, Time tracking, Reports and Dashboard pages and reload them.");
}

button.addEventListener("click", async () => {
    button.disabled = true;
    logBox.textContent = "Working...";

    try {
        await run();
    } catch (error) {
        log(`\nStopped: ${error.message}`);
    } finally {
        button.disabled = false;
    }
});
