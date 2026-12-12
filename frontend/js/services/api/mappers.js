/* ========================================
   MAPPERS
   Translate between the shapes the pages already use (lower-case
   words, nested settings) and the API contract (PascalCase enums,
   flat booleans). Pure functions, no I/O.
======================================== */

const capitalize = (value) => {
    const text = String(value ?? "");

    return text ? text.charAt(0).toUpperCase() + text.slice(1).toLowerCase() : text;
};

export const toApiWorkspaceType = (type) => capitalize(type || "personal");
export const toUiWorkspaceType = (type) => String(type ?? "").toLowerCase();
export const toUiRole = (role) => String(role ?? "").toLowerCase();
export const toApiRole = (role) => capitalize(role);


/* Session object kept by the pages (names only; the real session is the HttpOnly cookie). */
export function buildSession({ user, workspace = null, isClientUser = false }) {
    return {
        userId: user.id,
        name: user.fullName,
        email: user.email,
        workspaceType: isClientUser && !workspace ? "client" : (workspace ? toUiWorkspaceType(workspace.type) : null),
        workspace: workspace?.name ?? null,
        workspaceId: workspace?.id ?? null,
        role: workspace ? toUiRole(workspace.myRole ?? workspace.role) : null,
        live: true
    };
}


/* ---------- preferences (users/me/preferences) ---------- */

export function preferencesFromApi(api, current) {
    return {
        ...current,
        theme: String(api.theme).toLowerCase(),
        language: api.language,
        timeZone: api.timeZone,
        weekStart: String(api.weekStartsOn).toLowerCase()
    };
}

export function preferencesToApi(values, currentApi) {
    return {
        timeZone: values.timeZone || currentApi.timeZone,
        currency: currentApi.currency,
        language: values.language || currentApi.language,
        theme: capitalize(values.theme || currentApi.theme),
        weekStartsOn: capitalize(values.weekStart || currentApi.weekStartsOn)
    };
}


/* ---------- notification preferences ---------- */

export function notificationsFromApi(api, current) {
    return {
        ...current,
        types: {
            ...current.types,
            taskAssignments: api.notifyTaskAssigned,
            mentions: api.notifyTaskComments,
            teamInvitations: api.notifyInvitations,
            deliverableReviews: api.notifyDeliverables,
            clientFeedback: api.notifyDeliverables,
            projectUpdates: api.notifyProjectMembership
        }
    };
}

export function notificationsToApi(notifications) {
    const types = notifications.types ?? {};

    return {
        notifyTaskAssigned: Boolean(types.taskAssignments),
        notifyTaskComments: Boolean(types.mentions),
        notifyInvitations: Boolean(types.teamInvitations),
        notifyDeliverables: Boolean(types.deliverableReviews || types.clientFeedback),
        notifyProjectMembership: Boolean(types.projectUpdates)
    };
}


/* Converts a "data:image/jpeg;base64,..." URL (what preparePhoto returns) into a File. */
export function dataUrlToFile(dataUrl, fileName = "avatar.jpg") {
    const [header, payload] = String(dataUrl).split(",");
    const type = /data:([^;]+)/.exec(header)?.[1] ?? "image/jpeg";
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
    }

    return new File([bytes], fileName, { type });
}
