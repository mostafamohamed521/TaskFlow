/* ========================================
   CONFIRM EMAIL CHANGE PAGE
   Opened from the link mailed to the NEW address:
   confirm-email-change.html?userId=...&email=...&token=...
   Needs the API; the demo has no email to confirm.
======================================== */

import { getQueryParam } from "../../core/paths.js";
import { call } from "../../api/client.js";
import { store } from "../../core/storage.js";

const loadingSection = document.querySelector("#verified-loading");
const successSection = document.querySelector("#verified-success");
const errorSection = document.querySelector("#verified-error");


function showSection(section) {
    [loadingSection, successSection, errorSection].forEach((candidate) => {
        candidate.hidden = candidate !== section;
    });

    const heading = section.querySelector("h1");

    if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus();
    }
}


async function confirmChange() {
    const userId = getQueryParam("userId");
    const newEmail = getQueryParam("email");
    const token = getQueryParam("token");

    if (!userId || !newEmail || !token) {
        showSection(errorSection);

        return;
    }

    try {
        await call((api) => api.auth.confirmEmailChange({ userId, newEmail, token }));

        /* The server ends the old sessions; drop the stale local account too. */
        store.remove("session");
        showSection(successSection);
    } catch (error) {
        showSection(errorSection);
    }
}


confirmChange();
