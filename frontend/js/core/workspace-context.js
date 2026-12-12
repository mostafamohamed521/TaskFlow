/* ========================================
   WORKSPACE CONTEXT (demo only)

   Single source of truth for "which workspace is active".
   - The list is kept per account in browser storage.
   - The active workspace is mirrored into the demo session, so
     every page that reads the session shows the same workspace.
   - Changing it fires "taskflow:workspace-changed" so other
     modules can reload their data for the new workspace.

   Nothing here is real authorization. Replace with API calls.
======================================== */

import { store } from "./storage.js";
import { isApiMode, call } from "../api/client.js";
import { getSession, updateSession } from "../services/auth-service.js";


export const WORKSPACE_CHANGED_EVENT = "taskflow:workspace-changed";

const CURRENT_WORKSPACE_ID = "workspace-001";

/* Extra demo workspaces offered by the switcher. */
const DEMO_WORKSPACES = [
    { id: "workspace-002", name: "Northstar Team", type: "team", role: "member" },
    { id: "workspace-003", name: "Design Operations", type: "company", role: "admin" }
];

const TYPE_LABELS = {
    personal: "Personal",
    freelancer: "Freelancer",
    team: "Team",
    company: "Company"
};


/* ----------------------------------------
   Helpers
---------------------------------------- */

function capitalize(value) {
    const text = String(value || "");

    return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}


function listKey(email) {
    return `workspaces-v2:${email}`;
}


function activeKey(email) {
    return `active-workspace-id-v2:${email}`;
}


export function getWorkspaceTypeLabel(type) {
    return TYPE_LABELS[type] || "Personal";
}


export function getWorkspaceRoleLabel(role) {
    return capitalize(role || "member");
}


/* ----------------------------------------
   State
---------------------------------------- */

function buildWorkspaceList(session) {
    const list = [];

    if (session.workspace || session.workspaceId) {
        list.push({
            id: session.workspaceId || CURRENT_WORKSPACE_ID,
            name: session.workspace || "Workspace",
            type: (session.workspaceType || "personal").toLowerCase(),
            role: (session.role || "owner").toLowerCase()
        });
    }

    if (!isApiMode()) {
        DEMO_WORKSPACES.forEach((workspace) => {
            const isDuplicate = list.some((existing) => existing.name === workspace.name);

            if (session.workspace && !isDuplicate) {
                list.push({ ...workspace });
            }
        });
    }

    return list;
}


/* Reads the stored list, rebuilding it when the account's workspace changed. */
function readState(session) {
    const stored = store.get(listKey(session.email));
    const isStale = !Array.isArray(stored)
        || (session.workspace && !stored.some((workspace) => workspace.name === session.workspace));

    if (!isStale) {
        return stored;
    }

    const list = buildWorkspaceList(session);

    store.set(listKey(session.email), list);
    store.remove(activeKey(session.email));

    return list;
}

export async function syncWorkspacesFromApi() {
    const session = getSession();
    if (!isApiMode() || !session) return [];

    try {
        const result = await call((api) => api.workspaces.list({ page: 1, pageSize: 50 }));
        const mapped = (result?.items ?? []).map((w) => ({
            id: w.id,
            name: w.name,
            type: String(w.type || "personal").toLowerCase(),
            role: String(w.role || w.myRole || "member").toLowerCase()
        }));

        if (mapped.length) {
            store.set(listKey(session.email), mapped);
            const active = getActiveWorkspace();
            const current = mapped.find((w) => w.id === active?.id) || mapped.find((w) => w.name === session.workspace) || mapped[0];
            if (current) {
                store.set(activeKey(session.email), current.id);
                updateSession({ workspaceId: current.id, workspace: current.name, workspaceType: current.type, role: current.role });
            }
        }
        return mapped;
    } catch {
        return getWorkspaces();
    }
}

export function getActiveWorkspaceId() {
    return getActiveWorkspace()?.id ?? getSession()?.workspaceId ?? null;
}


/** Workspaces the signed-in account can open. Empty when there is none. */
export function getWorkspaces() {
    const session = getSession();

    if (!session) {
        return [];
    }

    return readState(session);
}


/** The active workspace, or null when the account has no workspace. */
export function getActiveWorkspace() {
    const session = getSession();

    if (!session) {
        return null;
    }

    const list = readState(session);
    const storedId = store.get(activeKey(session.email));

    return list.find((workspace) => workspace.id === storedId)
        || list.find((workspace) => workspace.name === session.workspace)
        || list[0]
        || null;
}


/**
 * Makes a workspace active. Returns the workspace, or null when the
 * id is not one of the account's workspaces.
 */
export function setActiveWorkspace(workspaceId) {
    const session = getSession();
    const workspace = getWorkspaces().find((item) => item.id === workspaceId);

    if (!session || !workspace) {
        return null;
    }

    store.set(activeKey(session.email), workspace.id);
    updateSession({
        workspaceId: workspace.id,
        workspace: workspace.name,
        workspaceType: workspace.type,
        role: workspace.role
    });

    document.dispatchEvent(
        new CustomEvent(WORKSPACE_CHANGED_EVENT, {
            detail: { workspaceId: workspace.id }
        })
    );

    return workspace;
}
