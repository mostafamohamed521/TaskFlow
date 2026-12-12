/* ========================================
   MOCK PLANNING SEED (TEMPORARY, read only)

   Stand-in for the Workspaces / Projects / Members module
   (Ahmed) and the Tasks module (Alaa) until they exist.
   Time Tracking, Calendar, Gantt and Reports read through
   these three functions only. When the real services are
   ready, keep the function names and swap the bodies.

   Demo data. Not real people or real projects.
======================================== */

import { memberIdFromEmail, workspaceIdFromName } from "../../modules/time-tracking/time-context.js";
import { isApiMode } from "../../api/client.js";


const NORTHWIND_ID = workspaceIdFromName("Northwind Studio");
const MONA_ID = workspaceIdFromName("Mona Adel Design");

const KARIM_ID = memberIdFromEmail("team@demo.example");
const LAYLA_ID = memberIdFromEmail("layla@demo.example");
const YOUSSEF_ID = memberIdFromEmail("youssef@demo.example");
const MONA_MEMBER_ID = memberIdFromEmail("freelancer@demo.example");


const MEMBERS = [
    { id: KARIM_ID, workspaceId: NORTHWIND_ID, name: "Karim Said", email: "team@demo.example", role: "member" },
    { id: LAYLA_ID, workspaceId: NORTHWIND_ID, name: "Layla Hassan", email: "layla@demo.example", role: "admin" },
    { id: YOUSSEF_ID, workspaceId: NORTHWIND_ID, name: "Youssef Samir", email: "youssef@demo.example", role: "member" },
    { id: MONA_MEMBER_ID, workspaceId: MONA_ID, name: "Mona Adel", email: "freelancer@demo.example", role: "owner" }
];

const PROJECTS = [
    { id: "project-001", workspaceId: NORTHWIND_ID, name: "Website Redesign", status: "active" },
    { id: "project-002", workspaceId: NORTHWIND_ID, name: "Mobile App", status: "active" },
    { id: "project-003", workspaceId: MONA_ID, name: "Brand Identity", status: "active" }
];

const TASKS = [
    {
        id: "task-001", projectId: "project-001", title: "Design Homepage", status: "in-progress",
        assigneeIds: [KARIM_ID], startDate: "2026-11-15", dueDate: "2026-11-20", completedAt: null
    },
    {
        id: "task-002", projectId: "project-001", title: "Build Navigation", status: "todo",
        assigneeIds: [LAYLA_ID], startDate: "2026-11-21", dueDate: "2026-11-25", completedAt: null
    },
    {
        id: "task-003", projectId: "project-001", title: "Collect Content", status: "done",
        assigneeIds: [KARIM_ID, YOUSSEF_ID], startDate: "2026-11-10", dueDate: "2026-11-14",
        completedAt: "2026-11-13T16:00:00+02:00"
    },
    {
        id: "task-004", projectId: "project-002", title: "Onboarding Screens", status: "todo",
        assigneeIds: [YOUSSEF_ID], startDate: null, dueDate: "2026-12-02", completedAt: null
    },
    {
        id: "task-005", projectId: "project-003", title: "Logo Concepts", status: "in-progress",
        assigneeIds: [MONA_MEMBER_ID], startDate: "2026-11-16", dueDate: "2026-11-24", completedAt: null
    },
    {
        id: "task-006", projectId: "project-003", title: "Color Palette", status: "todo",
        assigneeIds: [MONA_MEMBER_ID], startDate: null, dueDate: null, completedAt: null
    }
];


/* API mode: the demo arrays are replaced by the workspace's real members, projects and tasks. */
if (isApiMode()) {
    const live = await (await import("../api/live-time-data.js")).hydrate().catch(() => null);

    if (live) {
        MEMBERS.splice(0, MEMBERS.length, ...live.members);
        PROJECTS.splice(0, PROJECTS.length, ...live.projects);
        TASKS.splice(0, TASKS.length, ...live.tasks);
    }
}


export function getMembers(workspaceId) {
    return structuredClone(MEMBERS.filter((member) => member.workspaceId === workspaceId));
}


export function getProjects(workspaceId) {
    return structuredClone(PROJECTS.filter((project) => project.workspaceId === workspaceId));
}


/** Tasks of one project, or of every project in the workspace when projectId is omitted. */
export function getTasks(workspaceId, projectId = null) {
    const projectIds = getProjects(workspaceId).map((project) => project.id);

    return structuredClone(
        TASKS.filter((task) => projectIds.includes(task.projectId) && (!projectId || task.projectId === projectId))
    );
}