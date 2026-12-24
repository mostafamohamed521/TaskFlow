/* ========================================
   SECURITY SETTINGS
   Change Password and Change Email dialogs,
   demo login sessions.
======================================== */

import { initAppShell } from "../../core/app-shell.js";
import { closeModal, confirmDialog, initModals, openModal } from "../../modules/modal-manager.js";
import { getAccountSettings, formatDateTime } from "../../modules/settings-state.js";
import { maskEmail } from "../../services/auth-service.js";
import { call, isApiMode } from "../../api/client.js";

import {
    changePassword,
    getPendingEmail,
    requestEmailChange,
    resendEmailVerification
} from "../../services/security-service.js";

import {
    applyFormErrors,
    clearFormErrors,
    enableLiveValidation,
    validateEmailField
} from "../../modules/form-validation.js";

import {
    STRONG_PASSWORD_REQUIREMENTS,
    getRequirementResults,
    validateNewPassword,
    validatePasswordConfirmation
} from "../../modules/password-utils.js";

import { handleAsyncSubmit, setButtonLoading } from "../../modules/form-state.js";
import { initPasswordToggles } from "../../modules/password-visibility.js";
import { bindStrengthMeter } from "../../modules/password-strength.js";
import { showToast } from "../../modules/toast-manager.js";


const passwordForm = document.querySelector("#password-form");
const emailForm = document.querySelector("#email-form");

let context = null;


/* ========================================
   CHANGE PASSWORD
======================================== */

function readPasswordValues() {
    return {
        currentPassword: passwordForm.elements.currentPassword.value,
        newPassword: passwordForm.elements.newPassword.value,
        confirmPassword: passwordForm.elements.confirmPassword.value
    };
}


function validatePasswordChange(values) {
    const errors = {
        currentPassword: values.currentPassword ? "" : "Enter your current password.",
        newPassword: validateNewPassword(values.newPassword, STRONG_PASSWORD_REQUIREMENTS),
        confirmPassword: validatePasswordConfirmation(values.newPassword, values.confirmPassword)
    };

    if (!errors.newPassword && values.newPassword === values.currentPassword) {
        errors.newPassword = "Choose a password that is different from your current one.";
    }

    return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}


function renderRequirements() {
    const list = document.querySelector("#new-password-requirements");
    const results = getRequirementResults(passwordForm.elements.newPassword.value, STRONG_PASSWORD_REQUIREMENTS);

    list.replaceChildren(
        ...results.map((result) => {
            const item = document.createElement("li");
            const state = document.createElement("span");

            item.className = "tf-requirements__item";
            item.dataset.met = String(result.met);
            item.textContent = result.label;

            state.className = "tf-visually-hidden";
            state.textContent = result.met ? " (met)" : " (not met)";
            item.append(state);

            return item;
        })
    );
}


/* Password values live only in the form; they are wiped on close. */
function resetPasswordForm() {
    passwordForm.reset();
    clearFormErrors(passwordForm);
    document.querySelector("#password-alert").hidden = true;
    passwordForm.elements.newPassword.dispatchEvent(new Event("input"));
    renderRequirements();
}


const runPasswordChange = handleAsyncSubmit(passwordForm, {
    onSubmit: async () => {
        await changePassword(readPasswordValues());
        closeModal("password-modal");
        showToast(
            isApiMode()
                ? "Password updated. Other devices have been signed out."
                : "Demo: password change simulated. No password was changed or stored.",
            { type: "success" }
        );
    },
    loadingText: "Updating...",
    alertElement: document.querySelector("#password-alert")
});


function handlePasswordSubmit(event) {
    event.preventDefault();

    if (!applyFormErrors(passwordForm, validatePasswordChange(readPasswordValues()))) {
        return;
    }

    runPasswordChange();
}


function initPasswordDialog() {
    initPasswordToggles(passwordForm);
    bindStrengthMeter(passwordForm.elements.newPassword, document.querySelector("#new-password-strength"));
    passwordForm.elements.newPassword.addEventListener("input", renderRequirements);
    renderRequirements();

    enableLiveValidation(passwordForm, validatePasswordChange, readPasswordValues);
    passwordForm.addEventListener("submit", handlePasswordSubmit);

    document.querySelector("#password-modal").addEventListener("tf:modal-close", resetPasswordForm);
}


/* ========================================
   CHANGE EMAIL
======================================== */

function readEmailValues() {
    return {
        newEmail: emailForm.elements.newEmail.value.trim().toLowerCase(),
        confirmEmail: emailForm.elements.confirmEmail.value.trim().toLowerCase(),
        currentPassword: emailForm.elements.currentPassword?.value ?? ""
    };
}


function validateEmailChange(values) {
    const errors = {};
    const formatError = validateEmailField(values.newEmail);

    if (formatError) {
        errors.newEmail = formatError;
    } else if (values.newEmail === context.email.toLowerCase()) {
        errors.newEmail = "This is already your current email address.";
    }

    if (isApiMode() && !values.currentPassword) {
        errors.currentPassword = "Enter your current password to confirm this change.";
    }

    if (!values.confirmEmail) {
        errors.confirmEmail = "Confirm the new email address.";
    } else if (values.confirmEmail !== values.newEmail) {
        errors.confirmEmail = "Email addresses do not match.";
    }

    return errors;
}


function showEmailStep(step) {
    document.querySelector("#email-step-form").hidden = step !== "form";
    document.querySelector("#email-step-verify").hidden = step !== "verify";
}


function renderPendingEmail() {
    const note = document.querySelector("#pending-email-note");
    const pending = getPendingEmail(context.email);

    note.hidden = !pending;
    note.textContent = pending ? `Waiting for verification: ${maskEmail(pending)}` : "";
}


const runEmailChange = handleAsyncSubmit(emailForm, {
    onSubmit: async () => {
        const { newEmail, currentPassword } = readEmailValues();

        await requestEmailChange(context.email, newEmail, currentPassword);

        document.querySelector("#email-masked").textContent = maskEmail(newEmail);
        showEmailStep("verify");
        renderPendingEmail();
        document.querySelector("#email-resend").focus();
    },
    loadingText: "Sending..."
});


function handleEmailSubmit(event) {
    event.preventDefault();

    if (!applyFormErrors(emailForm, validateEmailChange(readEmailValues()))) {
        return;
    }

    runEmailChange();
}


async function handleResend(event) {
    const button = event.currentTarget;

    setButtonLoading(button, true, "Sending...");

    try {
        await resendEmailVerification();
        showToast(isApiMode()
            ? "A new verification email is on its way."
            : "Demo: a new verification email would be sent now. No email was sent.");
    } catch (error) {
        showToast(error.message, { type: "error" });
    }

    setButtonLoading(button, false);
}


function initEmailDialog() {
    const modal = document.querySelector("#email-modal");

    emailForm.elements.currentEmail.value = context.email;

    /* The current-password field only exists for the real API (it re-checks the password). */
    emailForm.querySelectorAll("[data-live-only]").forEach((field) => {
        field.hidden = !isApiMode();
    });

    enableLiveValidation(emailForm, validateEmailChange, readEmailValues);
    emailForm.addEventListener("submit", handleEmailSubmit);
    document.querySelector("#email-resend").addEventListener("click", handleResend);

    modal.addEventListener("tf:modal-open", () => {
        emailForm.reset();
        emailForm.elements.currentEmail.value = context.email;
        clearFormErrors(emailForm);
        showEmailStep("form");
    });

    renderPendingEmail();
}


/* ========================================
   LOGIN SESSIONS (current browser + one example)
======================================== */

function describeCurrentDevice() {
    const agent = navigator.userAgent;

    const os = [
        ["Windows", /Windows/],
        ["macOS", /Mac OS X/],
        ["Android", /Android/],
        ["iOS", /iPhone|iPad/],
        ["Linux", /Linux/]
    ].find(([, pattern]) => pattern.test(agent))?.[0] || "This device";

    const browser = [
        ["Edge", /Edg\//],
        ["Chrome", /Chrome\//],
        ["Firefox", /Firefox\//],
        ["Safari", /Safari\//]
    ].find(([, pattern]) => pattern.test(agent))?.[0] || "Browser";

    return `${os} • ${browser}`;
}


/** The API sends ISO strings; the shared formatter needs a Date. */
function formatSeen(value, preferences) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "unknown" : formatDateTime(date, preferences);
}

function createLiveSessionItem(s, preferences, onRevoke) {
    const li = document.createElement("li");
    li.className = "tf-session";
    const info = document.createElement("div");
    info.className = "tf-session__info";
    const title = document.createElement("p");
    title.className = "tf-session__title";
    title.textContent = s.userAgent ? s.userAgent.slice(0, 64) : "Browser Session";
    const meta = document.createElement("p");
    meta.className = "tf-session__meta";
    meta.textContent = `${s.ipPrefix || "Unknown IP"} • Last seen ${formatSeen(s.lastSeenAt || s.createdAt, preferences)}`;
    info.append(title, meta);
    li.append(info);

    if (s.isCurrent) {
        const pill = document.createElement("span");
        pill.className = "tf-pill tf-pill--green tf-pill--dot";
        pill.textContent = "Active now";
        li.append(pill);
    } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tf-button tf-button--secondary tf-button--outline-small";
        btn.textContent = "Revoke";
        btn.addEventListener("click", () => onRevoke(s.id, li));
        li.append(btn);
    }
    return li;
}

async function loadLiveSessions(preferences) {
    const list = document.querySelector("#session-list");
    const signOutAllBtn = document.querySelector("#sign-out-everywhere");
    const manageBtn = document.querySelector("#manage-sessions");
    if (!list) return;

    try {
        const sessions = await call((api) => api.auth.sessions());
        list.replaceChildren(...(sessions ?? []).map((s) => createLiveSessionItem(s, preferences, async (id, row) => {
            try {
                await call((api) => api.auth.revokeSession(id));
                row.remove();
                showToast("Session revoked.", { type: "success" });
            } catch (error) {
                showToast(error?.message || "Could not revoke session.", { type: "error" });
            }
        })));
        if (manageBtn) manageBtn.hidden = true;
        if (signOutAllBtn) {
            signOutAllBtn.hidden = false;
            signOutAllBtn.addEventListener("click", async () => {
                if (!(await confirmDialog({ title: "Sign out everywhere?", body: "Every device, including this browser, will be signed out.", confirmText: "Sign out all", danger: true }))) return;
                await call((api) => api.auth.signOutEverywhere()).catch(() => {});
                window.location.assign("../../auth/login.html");
            });
        }
    } catch (error) {
        /* fallback if unavailable */
        console.warn("Could not load live sessions", error);
    }
}

function showTwoFactorPanel(panelId) {
    ["tfa-setup-panel", "tfa-manage-panel", "tfa-codes-panel"].forEach((id) => {
        const node = document.querySelector(`#${id}`);
        if (node) node.hidden = id !== panelId;
    });
}

function showRecoveryCodes(codes) {
    const list = document.querySelector("#tfa-codes-list");
    if (!list) return;
    list.replaceChildren(...(codes ?? []).map((code) => {
        const li = document.createElement("li");
        li.textContent = code;
        return li;
    }));
    showTwoFactorPanel("tfa-codes-panel");
}

async function refreshTwoFactorStatus() {
    const badge = document.querySelector("#two-factor-badge");
    const text = document.querySelector("#two-factor-text");
    const btn = document.querySelector("#two-factor-btn");
    const remaining = document.querySelector("#tfa-remaining-codes");
    if (!isApiMode() || !btn) return null;

    btn.hidden = false;
    try {
        const status = await call((api) => api.auth.twoFactorStatus());
        const enabled = Boolean(status?.enabled);
        if (badge) {
            badge.textContent = enabled ? "Enabled" : "Not enabled";
            badge.className = `tf-pill ${enabled ? "tf-pill--green" : "tf-pill--grey"}`;
        }
        if (text) {
            text.textContent = enabled
                ? `Two-factor authentication is active (${status.recoveryCodesLeft ?? 0} recovery codes remaining).`
                : "Protect your account with an authenticator app.";
        }
        if (remaining) {
            remaining.textContent = `Two-factor authentication is active. Recovery codes left: ${status.recoveryCodesLeft ?? 0}.`;
        }
        return status;
    } catch {
        return null;
    }
}

async function initTwoFactor() {
    if (!isApiMode()) return;
    const modal = document.querySelector("#two-factor-modal");
    const keyInput = document.querySelector("#tfa-manual-key");
    const uriHint = document.querySelector("#tfa-uri-hint");
    const enableForm = document.querySelector("#tfa-enable-form");
    const stepUpForm = document.querySelector("#tfa-stepup-form");
    const regenBtn = document.querySelector("#tfa-regen-codes");
    const copyKeyBtn = document.querySelector("#tfa-copy-key");
    const copyCodesBtn = document.querySelector("#tfa-copy-codes");
    let latestCodes = [];

    await refreshTwoFactorStatus();

    modal?.addEventListener("tf:modal-open", async () => {
        const status = await refreshTwoFactorStatus();
        if (status?.enabled) {
            stepUpForm?.reset();
            showTwoFactorPanel("tfa-manage-panel");
        } else {
            enableForm?.reset();
            try {
                const setup = await call((api) => api.auth.beginTwoFactorSetup());
                if (keyInput) keyInput.value = setup.manualEntryKey || "";
                if (uriHint) uriHint.textContent = setup.authenticatorUri ? `Account URI ready (${setup.authenticatorUri.slice(0, 48)}...)` : "";
            } catch (error) {
                showToast(error?.message || "Could not start 2FA setup.", { type: "error" });
            }
            showTwoFactorPanel("tfa-setup-panel");
        }
    });

    copyKeyBtn?.addEventListener("click", () => {
        if (keyInput?.value) navigator.clipboard?.writeText(keyInput.value);
        showToast("Setup key copied.", { type: "success" });
    });

    copyCodesBtn?.addEventListener("click", () => {
        if (latestCodes.length) navigator.clipboard?.writeText(latestCodes.join("\n"));
        showToast("Recovery codes copied.", { type: "success" });
    });

    enableForm?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const code = enableForm.elements.code.value.trim();
        if (!code) return;
        try {
            const res = await call((api) => api.auth.enableTwoFactor(code));
            latestCodes = res?.recoveryCodes ?? [];
            showToast("Two-factor authentication enabled.", { type: "success" });
            await refreshTwoFactorStatus();
            showRecoveryCodes(latestCodes);
        } catch (error) {
            showToast(error?.message || "Invalid verification code.", { type: "error" });
        }
    });

    const readStepUp = () => ({
        currentPassword: stepUpForm?.elements.currentPassword.value || null,
        twoFactorCode: stepUpForm?.elements.twoFactorCode.value.trim() || null
    });

    regenBtn?.addEventListener("click", async () => {
        try {
            const res = await call((api) => api.auth.regenerateRecoveryCodes(readStepUp()));
            latestCodes = res?.recoveryCodes ?? [];
            await refreshTwoFactorStatus();
            showRecoveryCodes(latestCodes);
            showToast("New recovery codes generated.", { type: "success" });
        } catch (error) {
            showToast(error?.message || "Enter your current password or 2FA code.", { type: "error" });
        }
    });

    stepUpForm?.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
            await call((api) => api.auth.disableTwoFactor(readStepUp()));
            await refreshTwoFactorStatus();
            closeModal("two-factor-modal");
            showToast("Two-factor authentication disabled.", { type: "success" });
        } catch (error) {
            showToast(error?.message || "Could not disable 2FA.", { type: "error" });
        }
    });
}

function renderSessions() {
    const preferences = getAccountSettings(context.email).preferences;
    if (isApiMode()) {
        loadLiveSessions(preferences);
        return;
    }

    const exampleDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    document.querySelector("#current-session-title").textContent = describeCurrentDevice();
    document.querySelector("#current-session-place").textContent = "This browser";
    document.querySelector("#current-session-time").textContent = formatDateTime(new Date(), preferences);
    document.querySelector("#example-session-time").textContent = formatDateTime(exampleDate, preferences);

    /* "Manage Sessions" reveals the other (example) session so it can be ended. */
    const manageButton = document.querySelector("#manage-sessions");

    manageButton.addEventListener("click", () => {
        const example = document.querySelector("#example-session");

        if (!example) {
            showToast("There are no other sessions to manage.");

            return;
        }

        example.hidden = !example.hidden;
        manageButton.setAttribute("aria-expanded", String(!example.hidden));
    });

    document.querySelector("#end-example-session").addEventListener("click", () => {
        document.querySelector("#example-session").remove();
        showToast("Example session removed from the list.", { type: "success" });
    });
}


function initializeSecurityPage() {
    context = initAppShell();

    if (!context) {
        return;
    }

    initModals();
    initPasswordDialog();
    initEmailDialog();
    renderSessions();
    initTwoFactor();

    if (window.location.hash === "#change-email") {
        openModal("email-modal", document.querySelector('[data-modal-open="email-modal"]'));
    }
}


initializeSecurityPage();
