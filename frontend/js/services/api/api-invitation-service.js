/* ========================================
   LIVE INVITATION SERVICE
   Same exports as mock/mock-invitation-service.js.

   - Team invitation links carry ?token=...  (GET /invitations/{token})
   - Client invitation links carry ?token=... (GET /client-invitations/{token})
   The preview never reveals the invited address (only a masked form).
   The role is decided by the server from the invitation; nothing here
   can change it.
======================================== */

import { call } from "../../api/client.js";
import { getSession } from "../mock/mock-auth-service.js";
import { toApiRole, toUiRole } from "./mappers.js";
import { updateSession } from "./api-auth-service.js";

export { INVITATION_STATES } from "../mock/mock-invitation-service.js";

const ROLE_LABELS = { owner: "Owner", admin: "Admin", member: "Team Member", viewer: "Viewer" };

const STATE_BY_STATUS = {
    Pending: "pending",
    Accepted: "accepted",
    Rejected: "revoked",
    Revoked: "revoked",
    Expired: "expired"
};


function readToken() {
    return new URLSearchParams(window.location.search).get("token");
}


function stateFor(status) {
    const state = STATE_BY_STATUS[status] ?? "expired";

    if (state === "pending" && !getSession()) {
        return "new-account";
    }

    return state;
}


function unavailable(kind) {
    return {
        kind,
        state: "expired",
        inviterName: "the sender",
        workspaceName: "this workspace",
        organizationName: "this workspace",
        invitedEmail: ""
    };
}


export async function getInvitation(kind) {
    const token = readToken();

    if (!token) {
        return unavailable(kind);
    }

    try {
        if (kind === "client") {
            const preview = await call((api) => api.clients.previewInvitation(token));

            return {
                kind: "client",
                organizationName: preview.workspaceName,
                teamName: preview.workspaceName,
                projectName: preview.clientName,
                projectSummary: "Client Portal access",
                duration: `Valid until ${new Date(preview.expiresAt).toLocaleDateString()}`,
                invitedEmail: preview.emailMasked,
                state: stateFor(preview.status),
                token
            };
        }

        const preview = await call((api) => api.workspaces.previewInvitation(token));
        const role = toUiRole(preview.role);

        return {
            kind: "team",
            inviterName: preview.invitedByName,
            workspaceName: preview.workspaceName,
            workspaceSummary: `${preview.workspaceType} workspace`,
            memberCount: "",
            projectCount: "",
            role: toApiRole(role),
            roleLabel: ROLE_LABELS[role] ?? toApiRole(role),
            invitedEmail: preview.emailMasked,
            state: stateFor(preview.status),
            token
        };
    } catch (error) {
        return unavailable(kind);
    }
}


export async function acceptInvitation(invitation) {
    if (invitation.kind === "client") {
        await call((api) => api.clients.acceptInvitation(invitation.token));
        updateSession({ workspaceType: "client", workspace: null, clientProject: invitation.projectName });

        return;
    }

    const result = await call((api) => api.workspaces.acceptInvitation(invitation.token));

    updateSession({
        workspaceType: "team",
        workspace: result.workspaceName,
        workspaceId: result.workspaceId,
        role: toUiRole(result.role)
    });
}


export async function declineInvitation(invitation) {
    if (invitation.kind === "client") {
        await call((api) => api.clients.rejectInvitation(invitation.token));

        return;
    }

    await call((api) => api.workspaces.rejectInvitation(invitation.token));
}


/**
 * Onboarding "Invite Team" step: sends the invitations (e-mails go out from the server).
 * Returns the ones that were created; throws only if none could be created.
 */
export async function createPendingInvitations(invitations, workspaceId) {
    if (!workspaceId) {
        throw new Error("Create your workspace first, then invite your team.");
    }

    const results = await Promise.allSettled(invitations.map((invitation) => call((api) => api.workspaces.invite(workspaceId, {
        email: invitation.email,
        role: toApiRole(invitation.role)
    }))));

    const created = results
        .map((result, index) => (result.status === "fulfilled"
            ? { id: result.value.id, email: invitations[index].email, role: invitations[index].role, status: "pending" }
            : null))
        .filter(Boolean);

    if (created.length === 0 && invitations.length > 0) {
        const firstFailure = results.find((result) => result.status === "rejected");

        throw firstFailure?.reason ?? new Error("We couldn't send the invitations.");
    }

    return created;
}
