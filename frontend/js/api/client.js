/* ========================================
   API CLIENT (singleton)
   Wraps the TaskFlow SDK (js/api/sdk, copied from
   backend/frontend-api-sdk/js) with the page-level behaviour the
   frontend needs: send the user to "session expired" on a 401 and to
   "access denied" on a 403 that is not a plain business rule.
======================================== */

import { createTaskFlowSdk, ApiError } from "./sdk/index.js";
import { API_CONFIG } from "../data/api-config.js";
import { store } from "../core/storage.js";

export { ApiError };

export const isApiMode = () => API_CONFIG.useApi === true;
export const getApiBaseUrl = () => API_CONFIG.baseUrl;

/* 401 codes that mean "these credentials are wrong", not "your session ended". */
const CREDENTIAL_CODES = new Set(["invalid_credentials", "account_locked"]);

const SESSION_EXPIRED_URL = new URL("../../pages/auth/session-expired.html", import.meta.url).href;
const LOGIN_URL = new URL("../../pages/auth/login.html", import.meta.url).href;

function onUnauthorized(error) {
    if (CREDENTIAL_CODES.has(error.code)) {
        return;
    }

    const hadSession = Boolean(store.get("session"));

    store.remove("session");

    const here = window.location.href;

    if (here === SESSION_EXPIRED_URL || here.startsWith(LOGIN_URL)) {
        return;
    }

    /* Public pages (landing, register...) keep working without a session. */
    if (hadSession) {
        window.location.replace(SESSION_EXPIRED_URL);
    }
}

let sdk = null;

export function getApi() {
    sdk ??= createTaskFlowSdk({ baseUrl: API_CONFIG.baseUrl, onUnauthorized });

    return sdk;
}

/**
 * Turns an ApiError into a plain Error whose message is the most specific
 * text we have (first field error, otherwise the server message), so the
 * existing form helpers can show it unchanged.
 */
export function toUserError(error) {
    if (!(error instanceof ApiError)) {
        return error instanceof Error ? error : new Error("Something went wrong. Please try again.");
    }

    const firstField = error.errors ? Object.values(error.errors).flat()[0] : null;
    // 502/503/504 are deliberate, sanitized upstream/availability errors (e.g. the AI service is not
    // configured or unreachable): show their message. Other 5xx stay generic and carry the trace id.
    const upstream = error.status === 502 || error.status === 503 || error.status === 504;
    const friendly = new Error(firstField || (error.status >= 500
        ? (upstream && error.message ? `${error.message} (Reference: ${error.traceId ?? "n/a"})` : `Something went wrong on our side. Reference: ${error.traceId ?? "n/a"}`)
        : error.message));

    friendly.code = error.code;
    friendly.status = error.status;
    friendly.errors = error.errors;

    return friendly;
}

/** Runs an SDK call and rethrows failures as friendly errors. */
export async function call(action) {
    try {
        return await action(getApi());
    } catch (error) {
        throw toUserError(error);
    }
}
