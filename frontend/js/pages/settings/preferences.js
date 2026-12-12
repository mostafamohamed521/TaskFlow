/* ========================================
   APP PREFERENCES
   Theme previews immediately and is applied on save
   (Cancel restores it). Date / time format and time
   zone drive how dates are shown in the app.
======================================== */

import { initAppShell, renderAccount } from "../../core/app-shell.js";
import { formatDateTime, getAccountSettings, getDefaultPreferences } from "../../modules/settings-state.js";
import { getThemePreference, previewTheme, saveTheme } from "../../modules/theme.js";
import { ensureTimeZoneOption, getBrowserTimeZone } from "../../modules/time-zones.js";
import { initSettingsForm } from "./settings-form.js";


const preferencesForm = document.querySelector("#preferences-form");
const exampleOutput = document.querySelector("#pref-date-example");

const THEME_LABELS = { light: "Light", dark: "Dark", system: "System" };
const PREVIEW_DATE = new Date(2026, 10, 12, 14, 30);

let accountEmail = "";


function fillPreferences(values) {
    const fields = preferencesForm.elements;
    const timeZone = values.timeZone || getBrowserTimeZone();

    ensureTimeZoneOption(fields.timeZone, timeZone);

    fields.theme.value = getThemePreference();
    fields.language.value = values.language;
    fields.timeZone.value = timeZone || fields.timeZone.options[0].value;
    fields.dateFormat.value = values.dateFormat;
    fields.timeFormat.value = values.timeFormat;
    fields.density.value = values.density;
    fields.defaultView.value = values.defaultView;
    fields.showCompleted.checked = values.showCompleted;
    fields.reduceMotion.checked = values.reduceMotion;
    fields.keepSidebar.checked = values.keepSidebar;

    previewTheme(fields.theme.value);
    renderExample();
}


function readPreferences() {
    const fields = preferencesForm.elements;

    /* Values that have no control on this screen keep their saved value. */
    const saved = getAccountSettings(accountEmail).preferences;

    return {
        ...saved,
        theme: fields.theme.value,
        language: fields.language.value,
        timeZone: fields.timeZone.value,
        dateFormat: fields.dateFormat.value,
        timeFormat: fields.timeFormat.value,
        density: fields.density.value,
        defaultView: fields.defaultView.value,
        showCompleted: fields.showCompleted.checked,
        reduceMotion: fields.reduceMotion.checked,
        keepSidebar: fields.keepSidebar.checked
    };
}


function renderExample() {
    const values = readPreferences();

    exampleOutput.textContent = formatDateTime(PREVIEW_DATE, values);
    document.querySelector("#preview-theme").textContent = THEME_LABELS[values.theme] || "System";
    document.querySelector("#preview-date").textContent = values.dateFormat;
    document.querySelector("#preview-time").textContent = values.timeFormat === "24" ? "24-hour" : "12-hour";
}


function handleFormChange(event) {
    if (event.target.name === "theme") {
        previewTheme(event.target.value);
    }

    renderExample();
}


function initializePreferencesPage() {
    const context = initAppShell();

    if (!context || !preferencesForm) {
        return;
    }

    accountEmail = context.email;

    initSettingsForm({
        form: preferencesForm,
        section: "preferences",
        email: context.email,
        fill: fillPreferences,
        read: readPreferences,
        statusElement: document.querySelector("#preferences-status"),
        successMessage: "Preferences saved.",
        onSaved: (values) => {
            saveTheme(values.theme);
            renderAccount();
        },
        onCancel: () => previewTheme(getThemePreference())
    });

    preferencesForm.addEventListener("change", handleFormChange);

    document.querySelector("#reset-preferences").addEventListener("click", () => {
        const defaults = getDefaultPreferences();

        fillPreferences({ ...defaults, timeZone: preferencesForm.elements.timeZone.value });
        /* Let the form notice the change so Save becomes available. */
        preferencesForm.dispatchEvent(new Event("change", { bubbles: true }));
    });
}


initializePreferencesPage();
