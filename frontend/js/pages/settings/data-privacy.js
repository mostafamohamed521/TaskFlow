/* ========================================
   DATA & PRIVACY
======================================== */

import { initAppShell, renderAccount } from "../../core/app-shell.js";
import { closeModal, initModals } from "../../modules/modal-manager.js";
import { getAccountSettings } from "../../modules/settings-state.js";
import { setButtonLoading } from "../../modules/form-state.js";
import { showToast } from "../../modules/toast-manager.js";

import {
    clearSavedSettings,
    exportAccountData,
    saveSection
} from "../../services/preferences-service.js";

import { previewTheme, getThemePreference } from "../../modules/theme.js";
import { isApiMode } from "../../api/client.js";


const privacyForm = document.querySelector("#privacy-form");
const privacyStatus = document.querySelector("#privacy-status");

let context = null;


function fillPrivacy(values) {
    const fields = privacyForm.elements;

    fields.profileVisibility.value = values.profileVisibility;
    fields.usageAnalytics.checked = values.usageAnalytics;
    fields.productFeedback.checked = values.productFeedback;
    fields.emailVisibility.value = values.emailVisibility;
}


function readPrivacy() {
    const fields = privacyForm.elements;

    return {
        ...getAccountSettings(context.email).privacy,
        profileVisibility: fields.profileVisibility.value,
        usageAnalytics: fields.usageAnalytics.checked,
        productFeedback: fields.productFeedback.checked,
        emailVisibility: fields.emailVisibility.value
    };
}


/* This screen has no Save button: every change is saved straight away. */
function initAutoSave() {
    const save = async () => {
        await saveSection(context.email, "privacy", readPrivacy());
        privacyStatus.textContent = "Privacy settings saved.";
        showToast("Privacy settings saved.", { type: "success" });
    };

    privacyForm.addEventListener("change", save);
    /* The email visibility select sits in another card, outside the form element. */
    privacyForm.elements.emailVisibility.addEventListener("change", save);
}


function initDownloads() {
    document.querySelector("#download-json").addEventListener("click", async () => {
        try {
            let stepUp = {};
            try {
                await exportAccountData(context.email, "json", stepUp);
            } catch (err) {
                if (isApiMode() && (err?.status === 403 || /step-up|password/i.test(err?.message || ""))) {
                    const pwd = window.prompt("Confirm your current password to export your account data:");
                    if (!pwd) return;
                    stepUp = { currentPassword: pwd };
                    await exportAccountData(context.email, "json", stepUp);
                } else {
                    throw err;
                }
            }
            showToast(
                isApiMode()
                    ? "JSON download started. It contains your account data from the server."
                    : "JSON download started. It contains data from this browser only.",
                { type: "success" }
            );
        } catch (error) {
            showToast(error.message || "We couldn't prepare your download.", { type: "error" });
        }
    });

}


function initClearData() {
    const confirmButton = document.querySelector("#clear-data-confirm");

    confirmButton.addEventListener("click", async () => {
        setButtonLoading(confirmButton, true, "Deleting...");
        await clearSavedSettings(context.email);
        setButtonLoading(confirmButton, false);
        closeModal("clear-data-modal");

        fillPrivacy(getAccountSettings(context.email).privacy);
        renderAccount();
        previewTheme(getThemePreference());

        showToast("Your saved settings were reset in this browser.", { type: "success" });
    });
}


function initializeDataPrivacyPage() {
    context = initAppShell();

    if (!context || !privacyForm) {
        return;
    }

    initModals();

    fillPrivacy(getAccountSettings(context.email).privacy);
    initAutoSave();
    initDownloads();
    initClearData();
}


initializeDataPrivacyPage();
