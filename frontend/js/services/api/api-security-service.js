/* ========================================
   LIVE SECURITY SERVICE
   Same exports as mock/mock-security-service.js.
   Passwords are sent over the API and never stored in the browser.
======================================== */

import { getAccountSettings, saveSettingsSection } from "../../modules/settings-state.js";
import { call } from "../../api/client.js";


export async function changePassword({ currentPassword, newPassword, confirmPassword }) {
    await call((api) => api.auth.changePassword({ currentPassword, newPassword, confirmPassword }));

    return { simulated: false };
}


/** The server re-checks the password, then mails a confirmation link to the NEW address. */
export async function requestEmailChange(accountEmail, newEmail, currentPassword) {
    await call((api) => api.users.requestEmailChange({ newEmail, currentPassword }));

    saveSettingsSection(accountEmail, "pendingEmail", newEmail);

    return { simulated: false };
}


/** There is no separate "resend" endpoint: submitting the form again sends a fresh link. */
export async function resendEmailVerification() {
    throw new Error("To get another email, close this window and submit the change again.");
}


export function getPendingEmail(accountEmail) {
    return getAccountSettings(accountEmail).pendingEmail;
}
