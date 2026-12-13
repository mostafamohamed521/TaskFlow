/* ========================================
   ACCOUNT CONTEXT
   Access guard (UI only; the server must enforce it), the account
   context read from the demo session, and the code that fills the
   sidebar, topbar and account menu with it.
======================================== */

import { getSession, restoreSession } from "../services/auth-service.js";
import { getAccountSettings } from "../modules/settings-state.js";
import { getTimeZoneLabel } from "../modules/time-zones.js";

/* Absolute, so the redirect is right from any page depth (a relative path sent people to /auth/... = 404). */
const AUTH_BASE = new URL("../../pages/auth/", import.meta.url).href;

/* New tab / restart: rebuild the UI session from the sign-in cookie before any guard looks at it. */
try {
    await restoreSession();
} catch {
    /* API unreachable: the guard below decides with whatever is cached */
}



const WORKSPACE_TYPE_LABELS = {
    personal: "Personal",
    freelancer: "Freelancer",
    team: "Team",
    company: "Company"
};



/* ----------------------------------------
   Access guard (UI only; the server must enforce this)
---------------------------------------- */

export function redirectIfNotAllowed(session) {
    const authBase = AUTH_BASE;

    if (!session) {
        window.location.replace(`${authBase}session-expired.html`);

        return true;
    }

    if (session.workspaceType === "client") {
        window.location.replace(`${authBase}access-denied.html`);

        return true;
    }

    return false;
}


/* ----------------------------------------
   Account context
---------------------------------------- */

export function formatRole(role) {
    if (!role) {
        return "Member";
    }

    return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
}


export function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) {
        return "U";
    }

    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}


export function getAccountContext() {
    const session = getSession();

    if (!session) {
        return null;
    }

    const settings = getAccountSettings(session.email);
    const name = settings.profile.fullName || session.name || "";

    return {
        session,
        settings,
        email: session.email,
        name,
        initials: getInitials(name),
        photo: settings.profile.photo,
        role: formatRole(session.role),
        isOwner: String(session.role).toLowerCase() === "owner",
        workspaceName: session.workspace || "No workspace yet",
        workspaceType: WORKSPACE_TYPE_LABELS[session.workspaceType] || "Personal",
        location: settings.profile.location,
        timeZone: getTimeZoneLabel(settings.preferences.timeZone)
    };
}


/* ----------------------------------------
   Rendering
---------------------------------------- */

function renderAvatar(element, context) {
    element.replaceChildren();

    if (context.photo) {
        const image = document.createElement("img");

        image.src = context.photo;
        image.alt = "";
        element.append(image);

        return;
    }

    element.textContent = context.initials;
}


function fillText(selector, values) {
    document.querySelectorAll(selector).forEach((element) => {
        const key = element.dataset.shell || element.dataset.summary;

        if (key in values) {
            element.textContent = values[key];
        }
    });
}


export function renderAccount(context = getAccountContext()) {
    if (!context) {
        return;
    }

    const values = {
        name: context.name,
        email: context.email,
        role: context.role,
        workspaceName: context.workspaceName,
        workspaceType: context.workspaceType,
        location: context.location,
        timeZone: context.timeZone
    };

    fillText("[data-shell]:not([data-shell='avatar'])", values);
    fillText("[data-summary]:not([data-summary='avatar']):not([data-summary='roleBadge'])", values);

    document.querySelectorAll("[data-shell='avatar'], [data-summary='avatar']").forEach((element) => {
        renderAvatar(element, context);
    });

    document.querySelectorAll("[data-fact]").forEach((fact) => {
        fact.hidden = !values[fact.dataset.fact];
    });

    document.querySelectorAll("[data-summary='roleBadge'] svg").forEach((crown) => {
        crown.style.display = context.isOwner ? "" : "none";
    });
}
