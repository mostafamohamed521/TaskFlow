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

import { getSession } from "../../services/mock/mock-auth-service.js";
import { getAccountSettings } from "../settings-state.js";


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


/**
 * Returns null when nobody is signed in. A signed-in person without a
 * workspace gets workspaceId null (pages show an empty state).
 */
export function getTimeContext() {
    const session = getSession();

    if (!session || !session.email) {
        return null;
    }

    const role = String(session.role || "member").toLowerCase();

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