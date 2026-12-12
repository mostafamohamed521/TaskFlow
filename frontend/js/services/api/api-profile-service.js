/* ========================================
   LIVE PROFILE SERVICE
   Same exports as mock/mock-profile-service.js.
   Server fields: fullName, jobTitle, phoneNumber, avatar, time zone,
   language. "Location" and "bio" have no server column yet and stay in
   this browser (see docs/frontend-integration/FRONTEND_API_MAPPING.md).
======================================== */

import { getAccountSettings, saveSettingsSection } from "../../modules/settings-state.js";
import { call } from "../../api/client.js";
import { dataUrlToFile, preferencesToApi } from "./mappers.js";
import { updateSession } from "./api-auth-service.js";

export { preparePhoto, validatePhoto } from "../mock/mock-profile-service.js";


export async function saveProfile(email, profile, timeZone, language) {
    const settings = getAccountSettings(email);
    const savedPhoto = settings.profile.photo;

    await call((api) => api.users.updateProfile({
        fullName: profile.fullName,
        jobTitle: profile.jobTitle ?? "",
        phoneNumber: profile.phone ?? ""
    }));

    const currentPreferences = await call((api) => api.users.preferences());

    await call((api) => api.users.updatePreferences(preferencesToApi({
        ...settings.preferences,
        timeZone,
        language: language || settings.preferences.language
    }, currentPreferences)));

    if (profile.photo && profile.photo !== savedPhoto && String(profile.photo).startsWith("data:")) {
        await call((api) => api.users.uploadAvatar(dataUrlToFile(profile.photo)));
    } else if (!profile.photo && savedPhoto) {
        await call((api) => api.users.deleteAvatar());
    }

    saveSettingsSection(email, "profile", profile);
    saveSettingsSection(email, "preferences", {
        ...settings.preferences,
        timeZone,
        language: language || settings.preferences.language
    });

    updateSession({ name: profile.fullName });
}
