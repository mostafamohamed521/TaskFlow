/* ========================================
   LIVE PREFERENCES SERVICE
   Same exports as mock/mock-preferences-service.js.

   - "preferences"  -> PUT /users/me/preferences (theme, language, time zone,
                       week start); the other display options stay local.
   - "notifications"-> PUT /users/me/notification-preferences (5 server flags);
                       channels, schedule and the remaining types stay local.
   - "privacy"      -> local only (no server model yet).
======================================== */

import {
    clearAccountSettings,
    getAccountSettings,
    saveSettingsSection
} from "../../modules/settings-state.js";

import { call } from "../../api/client.js";
import { notificationsToApi, preferencesToApi } from "./mappers.js";
import { getSession } from "../mock/mock-auth-service.js";
import { downloadFile, toCsv } from "../mock/mock-preferences-service.js";

export { downloadFile, toCsv };


export async function saveSection(email, section, values) {
    if (section === "preferences") {
        const current = await call((api) => api.users.preferences());

        await call((api) => api.users.updatePreferences(preferencesToApi(values, current)));
    }

    if (section === "notifications") {
        await call((api) => api.notifications.updatePreferences(notificationsToApi(values)));
    }

    return saveSettingsSection(email, section, values);
}


/** Builds the export from the server's POST /users/me/export endpoint (step-up protected). */
export async function buildExport(email, stepUp = {}) {
    const data = await call((api) => api.users.exportData({
        currentPassword: stepUp?.currentPassword || null,
        twoFactorCode: stepUp?.twoFactorCode || null
    }));

    return data;
}


export async function exportAccountData(email, format, stepUp = {}) {
    const data = await buildExport(email, stepUp);
    const stamp = new Date().toISOString().slice(0, 10);

    if (format === "csv") {
        downloadFile(`taskflow-account-data-${stamp}.csv`, toCsv(data), "text/csv");

        return;
    }

    downloadFile(`taskflow-account-data-${stamp}.json`, JSON.stringify(data, null, 4), "application/json");
}


/** Resets the browser-side settings cache only. */
export async function clearSavedSettings(email) {
    clearAccountSettings(email);
}


/** Anonymises and deletes the signed-in account via POST /users/me/delete (step-up required). */
export async function deleteLocalAccount(email, stepUp = {}) {
    await call((api) => api.users.deleteAccount({
        currentPassword: stepUp?.currentPassword || null,
        twoFactorCode: stepUp?.twoFactorCode || null,
        confirmation: "DELETE"
    }));
    clearAccountSettings(email);
    try {
        sessionStorage.clear();
        Object.keys(localStorage)
            .filter((k) => k.startsWith("tf:") && k !== "tf:theme")
            .forEach((k) => localStorage.removeItem(k));
    } catch {
        /* ignore storage restrictions */
    }
}
