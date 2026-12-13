/* ========================================
   LIVE DATA FOR THE WORKSPACE / PROJECT PAGES
   pages/app/workspaces/* and pages/app/projects/* are classic scripts that
   read one shared object (DB). In API mode `ahmed-loader.js` calls
   loadBundle() first and hands the result to those scripts, and the
   page handlers call the write functions below (window.TF_LIVE).
======================================== */

import { call } from "../../api/client.js";
import { getSession, updateSession } from "../auth-service.js";
import { dataUrlToFile } from "./mappers.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const dateLabel = (value) => {
    if (!value) {
        return "—";
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? "—" : `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
};

export const timeAgo = (value) => {
    const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);

    if (!Number.isFinite(minutes) || minutes < 1) {
        return "Just now";
    }

    if (minutes < 60) {
        return `${minutes} min ago`;
    }

    if (minutes < 1440) {
        return `${Math.round(minutes / 60)}h ago`;
    }

    return minutes < 2880 ? "Yesterday" : `${Math.round(minutes / 1440)} days ago`;
};

export const initials = (name) => String(name ?? "?").trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";

const PROJECT_STATUS_UI = { Planning: "Planning", Active: "In Progress", OnHold: "On Hold", Completed: "Completed", Cancelled: "Cancelled" };
const PROJECT_STATUS_API = Object.fromEntries(Object.entries(PROJECT_STATUS_UI).map(([api, ui]) => [ui, api]));
const VISIBILITY_UI = { Workspace: "Workspace members", Private: "Private" };
const ACCESS_UI = { Manager: "Full access", Editor: "Edit", Viewer: "View" };
const ACCESS_API = { "Full access": "Manager", Edit: "Editor", View: "Viewer" };
const ICONS = ["monitor", "brush", "layers", "code", "bolt"];
const TONES = ["l", "o", "p", "b", "l"];

export const projectStatusToApi = (ui) => PROJECT_STATUS_API[ui] ?? "Planning";
export const accessToApi = (ui) => ACCESS_API[ui] ?? "Editor";

/** Every page of a paged endpoint (max 100 per page). */
async function allPages(fetchPage) {
    const items = [];

    for (let page = 1; page <= 20; page += 1) {
        const result = await fetchPage({ page, pageSize: 100 });

        items.push(...result.items);

        if (items.length >= result.totalCount || result.items.length === 0) {
            break;
        }
    }

    return items;
}

const toWorkspace = (api, iconUrl) => ({
    id: api.id,
    name: api.name,
    type: api.type,
    role: api.myRole,
    desc: api.description ?? "",
    upd: timeAgo(api.updatedAt),
    members: api.memberCount ?? 0,
    projects: api.projectCount ?? 0,
    timeZone: api.timeZone,
    currency: api.currency,
    slug: api.slug,
    archived: Boolean(api.isArchived),
    iconImage: iconUrl ?? null,
    ico: "layers"
});

const toMember = (api) => ({
    id: api.userId,
    i: initials(api.fullName),
    n: api.fullName,
    e: api.email,
    r: api.role,
    j: dateLabel(api.joinedAt),
    st: "Active"
});

const INVITATION_UI = { Pending: "Pending", Accepted: "Accepted", Expired: "Expired" };

const toInvitation = (api) => ({
    id: api.id,
    i: initials(api.email.split("@")[0]),
    n: api.email.split("@")[0],
    e: api.email,
    r: api.role,
    s: dateLabel(api.lastSentAt ?? api.createdAt),
    x: api.status === "Accepted" ? "—" : dateLabel(api.expiresAt),
    st: INVITATION_UI[api.status] ?? "Expired",
    apiStatus: api.status
});

const toProjectMember = (api) => ({
    id: api.userId,
    i: initials(api.fullName),
    n: api.fullName,
    e: api.email,
    wr: api.workspaceRole,
    a: ACCESS_UI[api.accessLevel] ?? "View",
    d: dateLabel(api.addedAt)
});

export const toProject = (api, index = 0, members = null) => ({
    id: api.id,
    name: api.name,
    d: api.description ?? "",
    t: api.taskCount ?? 0,
    pr: api.progressPercent ?? 0,
    st: PROJECT_STATUS_UI[api.status] ?? api.status,
    ico: ICONS[index % ICONS.length],
    tone: TONES[index % TONES.length],
    u: timeAgo(api.updatedAt),
    m: (members ?? []).map((member) => member.i),
    mc: api.memberCount ?? members?.length ?? 0,
    sd: api.startDate ?? "",
    dd: api.dueDate ?? "",
    priority: api.priority,
    vis: VISIBILITY_UI[api.visibility] ?? api.visibility,
    workspace: api.workspaceId,
    archived: Boolean(api.isArchived),
    rowVersion: api.rowVersion ?? null
});

const ACTIVITY_STYLE = {
    project: ["folder", "l", "Project updated"],
    task: ["ok", "l", "Task updated"],
    member: ["userplus", "b", "Member update"],
    workspace: ["gear", "o", "Workspace updated"]
};

export function toActivity(api) {
    const kind = String(api.actionType ?? "").toLowerCase();
    const key = Object.keys(ACTIVITY_STYLE).find((name) => kind.includes(name)) ?? "workspace";
    const [icon, tone, title] = ACTIVITY_STYLE[key];

    return [icon, tone, title, `${api.actorName ? `${api.actorName}: ` : ""}${api.summary}`, timeAgo(api.createdAt)];
}

/** Tasks are optional here: a failure must not break the page. */
async function tryTasks(action) {
    try {
        return await action();
    } catch {
        return [];
    }
}

/**
 * Everything the workspace / project pages need, in the shapes they already use.
 * `query` is the page's location.search (?workspace=&project=).
 */
export async function loadBundle(query = new URLSearchParams(location.search)) {
    const [live, archivedWorkspaces] = await Promise.all([
        allPages((paging) => call((api) => api.workspaces.list({ ...paging, archived: false }))),
        allPages((paging) => call((api) => api.workspaces.list({ ...paging, archived: true }))).catch(() => [])
    ]);

    const ws = [...live, ...archivedWorkspaces].map((item) => toWorkspace(item, null));
    let wanted = query.get("workspace");
    const session = getSession();
    const projectParam = query.get("project");

    /* A project link may point into another workspace than the one in the session. */
    if (projectParam && !wanted) {
        wanted = await call((api) => api.projects.get(projectParam)).then((project) => project.workspaceId).catch(() => null);
    }

    const active = ws.find((item) => item.id === wanted)
        ?? ws.find((item) => item.id === session?.workspaceId && !item.archived)
        ?? ws.find((item) => !item.archived)
        ?? ws[0]
        ?? null;

    if (active && wanted === active.id && session?.workspaceId !== active.id) {
        updateSession({ workspaceId: active.id, workspace: active.name, workspaceType: active.type.toLowerCase(), role: active.role.toLowerCase() });
    }

    const bundle = { live: true, userId: session?.userId ?? null, ws, active, proj: [], arch: [], members: [], inv: [], pm: [], projectMembers: {}, projectId: query.get("project"), activity: [], overview: null, tasks: [], upcoming: [] };

    if (!active) {
        return bundle;
    }

    const [members, invitations, projects, archivedProjects] = await Promise.all([
        allPages((paging) => call((api) => api.workspaces.members(active.id, paging))),
        allPages((paging) => call((api) => api.workspaces.invitations(active.id, paging))).catch(() => []),
        allPages((paging) => call((api) => api.projects.list(active.id, { ...paging, archived: false }))),
        allPages((paging) => call((api) => api.projects.list(active.id, { ...paging, archived: true })))
    ]);

    bundle.members = members.map(toMember);
    bundle.inv = invitations.filter((item) => ["Pending", "Accepted", "Expired"].includes(item.status)).map(toInvitation);

    const memberLists = await Promise.all(projects.map((project) => call((api) => api.projects.members(project.id)).then((list) => list.map(toProjectMember)).catch(() => [])));

    bundle.proj = projects.map((project, index) => {
        bundle.projectMembers[project.id] = memberLists[index];

        return toProject(project, index, memberLists[index]);
    });
    bundle.arch = archivedProjects.map((project) => ({
        id: project.id,
        n: project.name,
        d: project.description ?? "",
        on: dateLabel(project.updatedAt),
        by: "—",
        t: project.taskCount ?? 0,
        project: toProject(project)
    }));

    bundle.wsOverview = await call((api) => api.workspaces.overview(active.id)).catch(() => null);

    if (bundle.wsOverview) {
        bundle.activity = bundle.wsOverview.recentActivity.map(toActivity);
        active.counts = bundle.wsOverview.counts;
    }

    bundle.upcoming = await tryTasks(async () => (await call((api) => api.tasks.mine({ workspaceId: active.id, pageSize: 6, sortBy: "dueDate" }))).items);

    const projectId = bundle.projectId && projects.some((project) => project.id === bundle.projectId) ? bundle.projectId : null;

    if (projectId) {
        const overview = await call((api) => api.projects.overview(projectId));

        bundle.projectOverview = overview;
        bundle.pm = bundle.projectMembers[projectId] ?? [];
        bundle.projectActivity = overview.recentActivity.map(toActivity);
        bundle.tasks = await tryTasks(async () => (await call((api) => api.tasks.list(projectId, { pageSize: 8, sortBy: "dueDate" }))).items);
    }

    return bundle;
}

/* ---------------- writes (called from the page scripts) ---------------- */

async function withRowVersion(read, write) {
    const current = await read();

    return write(current.rowVersion);
}

export const live = {
    async createWorkspace({ name, type, description, timeZone, currency, iconDataUrl }) {
        const workspace = await call((api) => api.workspaces.create({ name, type, description: description || null, timeZone, currency }));

        if (iconDataUrl) {
            await call((api) => api.workspaces.uploadIcon(workspace.id, dataUrlToFile(iconDataUrl))).catch(() => null);
        }

        return workspace;
    },

    async updateWorkspace(id, values) {
        const { iconDataUrl, ...fields } = values;
        const updated = await withRowVersion(() => call((api) => api.workspaces.get(id)), (rowVersion) => call((api) => api.workspaces.update(id, { ...fields, rowVersion })));

        if (iconDataUrl) {
            await call((api) => api.workspaces.uploadIcon(id, dataUrlToFile(iconDataUrl)));
        }

        const session = getSession();

        if (session?.workspaceId === id) {
            updateSession({ workspace: updated.name, workspaceType: String(updated.type).toLowerCase() });
        }

        return updated;
    },

    archiveWorkspace: (id) => call((api) => api.workspaces.archive(id)),
    restoreWorkspace: (id) => call((api) => api.workspaces.restore(id)),
    inviteMember: (workspaceId, email, role) => call((api) => api.workspaces.invite(workspaceId, { email, role })),
    resendInvitation: (workspaceId, invitationId) => call((api) => api.workspaces.resendInvitation(workspaceId, invitationId)),
    revokeInvitation: (workspaceId, invitationId) => call((api) => api.workspaces.revokeInvitation(workspaceId, invitationId)),
    changeMemberRole: (workspaceId, userId, role) => call((api) => api.workspaces.changeMemberRole(workspaceId, userId, role)),
    removeMember: (workspaceId, userId) => call((api) => api.workspaces.removeMember(workspaceId, userId)),

    createProject(workspaceId, { name, description, status, priority, visibility, startDate, dueDate, memberIds }) {
        return call((api) => api.projects.create(workspaceId, {
            name,
            description: description || null,
            status: projectStatusToApi(status),
            priority: priority || "Medium",
            visibility: visibility === "Private" ? "Private" : "Workspace",
            startDate: startDate || null,
            dueDate: dueDate || null,
            memberIds: memberIds ?? []
        }));
    },

    updateProject(id, { name, description, status, priority, visibility, startDate, dueDate }) {
        return withRowVersion(() => call((api) => api.projects.get(id)), (rowVersion) => call((api) => api.projects.update(id, {
            name,
            description: description || null,
            status: projectStatusToApi(status),
            priority,
            visibility: visibility === "Private" ? "Private" : "Workspace",
            startDate: startDate || undefined,
            dueDate: dueDate || undefined,
            clearStartDate: !startDate,
            clearDueDate: !dueDate,
            rowVersion
        })));
    },

    archiveProject: (id) => call((api) => api.projects.archive(id)),
    restoreProject: (id) => call((api) => api.projects.restore(id)),
    addProjectMember: (projectId, userId, access) => call((api) => api.projects.addMember(projectId, userId, accessToApi(access))),
    changeProjectMember: (projectId, userId, access) => call((api) => api.projects.changeMember(projectId, userId, accessToApi(access))),
    removeProjectMember: (projectId, userId) => call((api) => api.projects.removeMember(projectId, userId))
};
