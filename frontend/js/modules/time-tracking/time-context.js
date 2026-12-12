/* ========================================
   TIME CONTEXT
   The demo session has no workspaceId or memberId, so
   they are derived from the workspace name and the
   email. The same input always gives the same id, which
   keeps time entries and the timer attached to the same
   person between visits.

   When the real backend arrives, replace getTimeContext
   with the ids the API returns.
======================================== */

import { getSession } from "../../services/auth-service.js";
import { getAccountSettings } from "../settings-state.js";
import { isApiMode } from "../../api/client.js";

/* API mode: ids come from the signed-in session and the hydrated workspace snapshot, not from names. */
const LIVE = isApiMode() ? await (await import("../../services/api/live-time-data.js")).hydrate().catch(() => null) : null;


const TEAM_VIEW_ROLES = ["owner", "admin"];


function slugify(text) {
    return String(text || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}


export function workspaceIdFromName(name) {
    const slug = slugify(name);

    return slug ? `workspace-${slug}` : null;
}


export function memberIdFromEmail(email) {
    const slug = slugify(email);

    return slug ? `member-${slug}` : null;
}


import "../../shell/live-identity.js";

/**
 * Returns null when nobody is signed in. A signed-in person without a
 * workspace gets workspaceId null (pages show an empty state).
 */
export function getTimeContext() {
    const session = getSession();

    if (!session || !session.email) {
        return null;
    }

    const role = String(LIVE?.role || session.role || "member").toLowerCase();

    if (LIVE) {
        return {
            email: session.email,
            name: session.name || session.email,
            role,
            workspaceId: LIVE.workspaceId,
            workspaceName: LIVE.workspaceName || session.workspace || "",
            memberId: LIVE.userId,
            preferences: getAccountSettings(session.email).preferences,
            canViewTeam: LIVE.canViewTeam
        };
    }

    return {
        email: session.email,
        name: session.name || session.email,
        role,
        workspaceId: workspaceIdFromName(session.workspace),
        workspaceName: session.workspace || "",
        memberId: memberIdFromEmail(session.email),
        preferences: getAccountSettings(session.email).preferences,

        /* UI demo only: real permissions need backend authorization. */
        canViewTeam: TEAM_VIEW_ROLES.includes(role)
    };
}