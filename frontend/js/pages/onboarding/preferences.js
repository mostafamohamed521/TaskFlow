/* ========================================
   PREFERENCES (onboarding)
   Theme, language and notification choices. The theme is
   previewed live and saved with the other values in the
   onboarding state.
======================================== */

import { getOnboardingState, updateOnboardingState } from "./onboarding-state.js";
import { isApiMode, call } from "../../api/client.js";
import { ROUTES, navigateTo } from "../../core/paths.js";
import { saveTheme } from "../../modules/theme.js";
import { getBrowserTimeZone } from "../../modules/time-zones.js";
import { showToast } from "../../modules/toast-manager.js";


const DEFAULTS = {
    theme: "light",
    language: "en",
    taskReminders: true,
    projectUpdates: true,
    emailSummary: false
};

const form = document.querySelector("#preferences-form");


function readValues() {
    const data = new FormData(form);

    return {
        theme: String(data.get("theme") || DEFAULTS.theme),
        language: String(data.get("language") || DEFAULTS.language),
        taskReminders: form.elements.taskReminders.checked,
        projectUpdates: form.elements.projectUpdates.checked,
        emailSummary: form.elements.emailSummary.checked
    };
}


function fillForm() {
    const saved = { ...DEFAULTS, ...(getOnboardingState().preferences || {}) };
    const theme = getOnboardingState().preferences?.theme || DEFAULTS.theme;

    form.elements.theme.value = theme;
    form.elements.language.value = saved.language;
    form.elements.taskReminders.checked = saved.taskReminders;
    form.elements.projectUpdates.checked = saved.projectUpdates;
    form.elements.emailSummary.checked = saved.emailSummary;
}


function initializePreferencesPage() {
    if (!form) {
        return;
    }

    fillForm();

    /* The theme is applied when the user continues (these pages are light only). */
    form.addEventListener("change", () => {
        updateOnboardingState({ preferences: readValues() });
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const values = readValues();

        updateOnboardingState({ preferences: values });
        saveTheme(values.theme);
        if (isApiMode()) {
            const state = getOnboardingState();
            const themeMap = { light: "Light", dark: "Dark", system: "System" };
            const weekMap = { saturday: "Saturday", sunday: "Sunday", monday: "Monday" };
            try {
                await call((api) => api.users.updatePreferences({
                    timeZone: state.timeZone || getBrowserTimeZone() || "UTC",
                    currency: "USD",
                    language: values.language,
                    theme: themeMap[values.theme] || "Light",
                    weekStartsOn: weekMap[String(state.weekStartsOn || "").toLowerCase()] || "Monday"
                }));
                await call((api) => api.notifications.updatePreferences({
                    notifyTaskAssigned: Boolean(values.taskReminders),
                    notifyTaskComments: Boolean(values.taskReminders),
                    notifyInvitations: true,
                    notifyDeliverables: Boolean(values.projectUpdates),
                    notifyProjectMembership: Boolean(values.emailSummary)
                }));
            } catch (error) {
                showToast(error?.message || "Could not save preferences.", { type: "error" });
                return;
            }
        }
        navigateTo(ROUTES.onboardingComplete);
    });
}


initializePreferencesPage();
