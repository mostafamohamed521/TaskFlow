/* ========================================
   LIVE AUTH SERVICE (talks to the TaskFlow API)
   Same exports and return shapes as mock/mock-auth-service.js, so the
   pages do not change. The real session is the HttpOnly cookie
   "TaskFlow.Auth"; the object kept in storage is only a UI cache
   (name, email, workspace) and holds no token or password.
======================================== */

import { store } from "../../core/storage.js";
import { call } from "../../api/client.js";
import { buildSession, toUiWorkspaceType } from "./mappers.js";
import { hydrateAccountSettings } from "./api-settings-sync.js";


function saveSession(session, { remember = false } = {}) {
    store.set("session", session, { session: !remember });
}


function isRemembered() {
    try {
        return localStorage.getItem("tf:session") !== null;
    } catch (error) {
        return false;
    }
}


export function updateSession(changes) {
    const current = store.get("session") || {};

    saveSession({ ...current, ...changes }, { remember: isRemembered() });
}


/** Clears UI caches at once, then ends the server session. */
export async function signOut() {
    store.remove("session");
    try {
        sessionStorage.clear();
        Object.keys(localStorage)
            .filter((k) => k.startsWith("tf:") && k !== "tf:theme")
            .forEach((k) => localStorage.removeItem(k));
    } catch {
        /* ignore storage restrictions */
    }

    try {
        await call((api) => api.auth.logout());
    } catch (error) {
        /* The cookie may already be gone; the local state is cleared either way. */
    }
}


/** First workspace the user belongs to (joined first), or null. */
async function loadPrimaryWorkspace() {
    const page = await call((api) => api.workspaces.list({ pageSize: 1, sortBy: "joinedAt", sortDir: "asc" }));
    const items = page?.items ?? page?.data ?? [];

    return items[0] ?? null;
}


async function buildSessionFor(user, remember) {
    const me = await call((api) => api.auth.me());
    const workspace = me.workspaceCount > 0 ? await loadPrimaryWorkspace() : null;
    const session = buildSession({ user: me.user ?? user, workspace, isClientUser: me.isClientUser });

    saveSession(session, { remember });
    await hydrateAccountSettings(session.email).catch(() => { /* optional cache */ });

    return session;
}


export async function signIn({ email, password, remember, captchaToken }) {
    const result = await call((api) => api.auth.login({ email, password, rememberMe: Boolean(remember), captchaToken }));

    if (result?.requiresTwoFactor) {
        return {
            requiresTwoFactor: true,
            twoFactorToken: result.twoFactorToken,
            twoFactorMethod: result.twoFactorMethod || "Totp",
            remember: Boolean(remember)
        };
    }

    return buildSessionFor(result.user, remember);
}

export async function verifyTwoFactor({ twoFactorToken, code, isRecoveryCode = false, rememberDevice = false, remember = false }) {
    const result = await call((api) => api.auth.verifyTwoFactor({ twoFactorToken, code, isRecoveryCode, rememberDevice }));

    return buildSessionFor(result.user, remember);
}


/** Re-checks the cookie on page load; refreshes the UI cache or clears it. */
export async function revalidateSession() {
    const me = await call((api) => api.auth.currentSession());

    if (!me) {
        store.remove("session");

        return null;
    }

    const cached = store.get("session");

    if (cached?.live) {
        const workspace = me.workspaceCount > 0 ? await loadPrimaryWorkspace() : null;

        saveSession(buildSession({ user: me.user, workspace, isClientUser: me.isClientUser }), { remember: isRemembered() });
        await hydrateAccountSettings(me.user.email).catch(() => { /* optional cache */ });
    }

    return store.get("session");
}


/**
 * Asks the server (cookie) who is signed in and rebuilds the UI cache when it is missing
 * (new tab, browser restart with "remember me"). Returns the session, or null when signed out.
 */
export async function restoreSession() {
    const me = await call((api) => api.auth.currentSession());

    if (!me) {
        store.remove("session");

        return null;
    }

    if (!store.get("session")?.live) {
        const workspace = me.workspaceCount > 0 ? await loadPrimaryWorkspace() : null;

        saveSession(buildSession({ user: me.user, workspace, isClientUser: me.isClientUser }), { remember: isRemembered() });
    }

    return store.get("session");
}


/* ========================================
   REGISTER + EMAIL VERIFICATION
======================================== */

export async function register({ fullName, email, password, confirmPassword }) {
    await call((api) => api.auth.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        confirmPassword
    }));

    /* The server answers the same whether or not the address exists. */
    store.set("pending-registration", { name: fullName.trim(), email: email.trim().toLowerCase() }, { session: true });
}


export async function resendVerificationEmail() {
    const pending = store.get("pending-registration");

    if (!pending?.email) {
        throw new Error("Start from the sign-up page so we know where to send the email.");
    }

    await call((api) => api.auth.resendVerification(pending.email));

    return { simulated: false };
}


/** Link format: .../email-verified.html?userId=<guid>&token=<token>. */
export async function verifyEmailToken(token, userId) {
    if (!token || !userId) {
        return { status: "invalid" };
    }

    try {
        await call((api) => api.auth.verifyEmail({ userId, token }));
    } catch (error) {
        return { status: error.status === 400 ? "invalid" : "error" };
    }

    store.remove("pending-registration");

    return { status: "verified" };
}


/* ========================================
   PASSWORD RECOVERY
======================================== */

export async function requestPasswordReset(email) {
    await call((api) => api.auth.forgotPassword(email));

    return { simulated: false };
}


/** The server validates the token only when the new password is submitted. */
export async function checkResetLink(linkState, { email, token } = {}) {
    return { status: email && token ? "valid" : "invalid" };
}


export async function resetPassword({ email, token, newPassword, confirmPassword }) {
    await call((api) => api.auth.resetPassword({ email, token, newPassword, confirmPassword }));

    return { simulated: false };
}


export { toUiWorkspaceType };
