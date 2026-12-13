/* ========================================
   LIVE WORKSPACE SERVICE
   Same exports as mock/mock-workspace-service.js.
======================================== */

import { call } from "../../api/client.js";
import { toApiWorkspaceType, toUiRole, toUiWorkspaceType } from "./mappers.js";
import { updateSession } from "./api-auth-service.js";


/** Creates the workspace. The server makes the creator its Owner. */
export async function createWorkspace(details) {
    const workspace = await call((api) => api.workspaces.create({
        name: details.name,
        type: toApiWorkspaceType(details.type),
        description: details.description || null,
        timeZone: details.timeZone
    }));

    return {
        id: workspace.id,
        name: workspace.name,
        type: toUiWorkspaceType(workspace.type),
        description: workspace.description ?? "",
        timeZone: workspace.timeZone,
        weekStartsOn: details.weekStartsOn,
        role: toUiRole(workspace.myRole),
        memberCount: 1,
        projectCount: 0,
        taskCount: 0
    };
}


/** Onboarding is finished once the workspace exists: point the session at it. */
export async function completeOnboarding(workspace) {
    updateSession({
        workspaceType: workspace.type,
        workspace: workspace.name,
        workspaceId: workspace.id ?? null,
        role: "owner"
    });
}


/** Only the demo needs this (it remembers finished onboarding per browser). */
export function getCompletedWorkspace() {
    return null;
}

