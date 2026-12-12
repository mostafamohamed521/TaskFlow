/* ========================================
   SETTINGS SYNC
   The Settings pages read their values synchronously from the local
   settings store (modules/settings-state.js). In API mode that store is a
   cache of what the server holds: it is filled from the API after sign-in
   and after each page load, and the fields the server has no column for
   (location, bio, privacy, density...) stay local.
======================================== */

import { getAccountSettings, saveSettingsSection } from "../../modules/settings-state.js";
import { call } from "../../api/client.js";
import { notificationsFromApi, preferencesFromApi } from "./mappers.js";


export async function hydrateAccountSettings(email) {
    const [profile, preferences, notifications] = await Promise.all([
        call((api) => api.users.me()),
        call((api) => api.users.preferences()),
        call((api) => api.notifications.preferences())
    ]);

    const local = getAccountSettings(email);

    saveSettingsSection(email, "profile", {
        ...local.profile,
        fullName: profile.fullName,
        jobTitle: profile.jobTitle ?? "",
        phone: profile.phoneNumber ?? ""
    });

    saveSettingsSection(email, "preferences", preferencesFromApi(preferences, local.preferences));
    saveSettingsSection(email, "notifications", notificationsFromApi(notifications, local.notifications));
}
