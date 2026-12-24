/* ========================================
   REGISTER PAGE
======================================== */

import { register } from "../../services/auth-service.js";
import { ROUTES, navigateTo } from "../../core/paths.js";

import {
    applyFormErrors,
    enableLiveValidation,
    isBlank,
    validateEmailField
} from "../../modules/form-validation.js";

import {
    validateNewPassword,
    validatePasswordConfirmation
} from "../../modules/password-utils.js";

import { handleAsyncSubmit } from "../../modules/form-state.js";
import { initPasswordToggles } from "../../modules/password-visibility.js";
import { showToast } from "../../modules/toast-manager.js";
import { call, getApiBaseUrl, isApiMode } from "../../api/client.js";
import { clientInvitationPathFromInput, getClientInviteReturnUrl } from "../../modules/invite-link.js";


const registerForm = document.querySelector("#register-form");
const alertElement = document.querySelector("#register-alert");

const accountTypeButtons = document.querySelectorAll("[data-account-type]");
const clientPanel = document.querySelector("#client-invite-panel");
const clientBanner = document.querySelector("#client-invite-banner");
const clientInviteForm = document.querySelector("#client-invite-form");
const clientInviteInput = document.querySelector("#client-invite-link");
const clientInviteError = document.querySelector("#client-invite-error");

/* Set when the person arrives from a client invitation page. */
const inviteReturnUrl = getClientInviteReturnUrl();


function getRegisterValues() {
    const fields = registerForm.elements;

    return {
        fullName: fields.fullName.value.trim(),
        email: fields.email.value.trim(),
        password: fields.password.value,
        confirmPassword: fields.confirmPassword.value,
        terms: fields.terms.checked
    };
}


function validateFullName(fullName) {
    if (isBlank(fullName)) {
        return "Full name is required.";
    }

    if (fullName.length < 2 || fullName.length > 80) {
        return "Enter a name between 2 and 80 characters.";
    }

    return "";
}


function validateRegister(values) {
    const errors = {
        fullName: validateFullName(values.fullName),
        email: validateEmailField(values.email),
        password: validateNewPassword(values.password),
        confirmPassword: validatePasswordConfirmation(values.password, values.confirmPassword),
        terms: values.terms ? "" : "Please accept the Terms of Service and Privacy Policy to continue."
    };

    return Object.fromEntries(
        Object.entries(errors).filter(([, message]) => message)
    );
}


async function submitRegistration() {
    const values = getRegisterValues();

    /* The password goes to the API over HTTPS and is never stored in the browser
       (the demo service ignores it). */
    await register({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        confirmPassword: values.confirmPassword
    });

    navigateTo(inviteReturnUrl ? `${ROUTES.verifyEmail}?context=client` : ROUTES.verifyEmail);
}


const runSubmit = handleAsyncSubmit(registerForm, {
    onSubmit: submitRegistration,
    loadingText: "Creating account...",
    alertElement
});


function handleRegisterSubmit(event) {
    event.preventDefault();

    if (!applyFormErrors(registerForm, validateRegister(getRegisterValues()))) {
        return;
    }

    runSubmit();
}


let googleChallengeUrl = null;

/* Only Google is implemented by the API. GitHub / Microsoft buttons are hidden rather than left doing nothing. */
async function initSocialProviders() {
    document.querySelectorAll('[data-provider="GitHub"], [data-provider="Microsoft"]').forEach((button) => {
        button.hidden = true;
    });
    if (!isApiMode()) return;
    try {
        const providers = await call((api) => api.auth.externalProviders());
        if (providers?.googleEnabled) {
            const apiRoot = (getApiBaseUrl() || "").replace(/\/+$/, "");
            googleChallengeUrl = `${apiRoot}/api/v1/auth/external/google/challenge`;
        }
    } catch {
        /* External sign-in is optional. */
    }
}

function handleSocialClick(event) {
    const provider = event.currentTarget.dataset.provider;

    if (provider === "Google" && googleChallengeUrl) {
        window.location.assign(googleChallengeUrl);
        return;
    }

    showToast("Google sign-in is not set up on this server yet. Please register with your email.", {
        type: "warning"
    });
}


function setAccountType(type) {
    const isClient = type === "client";
    /* With a real invitation in hand the client sees the normal form (plus a banner). */
    const showClientPanel = isClient && !inviteReturnUrl;

    accountTypeButtons.forEach((button) => {
        button.setAttribute("aria-checked", String(button.dataset.accountType === type));
    });

    document.querySelectorAll("[data-team-only]").forEach((element) => {
        element.hidden = showClientPanel;
    });

    clientPanel.hidden = !showClientPanel;
    clientBanner.hidden = !(isClient && inviteReturnUrl);
}


function handleClientInviteSubmit(event) {
    event.preventDefault();

    const target = clientInvitationPathFromInput(clientInviteInput.value);

    if (!target) {
        clientInviteError.textContent = "That doesn't look like a valid invitation link. Copy it from your invitation email and try again.";
        clientInviteInput.setAttribute("aria-invalid", "true");
        clientInviteInput.focus();
        return;
    }

    clientInviteError.textContent = "";
    clientInviteInput.removeAttribute("aria-invalid");
    window.location.assign(target);
}


function initializeAccountType() {
    if (!accountTypeButtons.length) {
        return;
    }

    accountTypeButtons.forEach((button) => {
        button.addEventListener("click", () => setAccountType(button.dataset.accountType));
    });

    clientInviteForm?.addEventListener("submit", handleClientInviteSubmit);
    clientInviteInput?.addEventListener("input", () => {
        clientInviteError.textContent = "";
    });

    /* Keep the invitation when switching to Sign In. */
    if (inviteReturnUrl) {
        const loginHref = `login.html?returnUrl=${encodeURIComponent(inviteReturnUrl)}`;

        document.querySelectorAll("#register-signin-tab, #register-signin-link").forEach((link) => {
            link.setAttribute("href", loginHref);
        });
    }

    const requestedType = new URLSearchParams(window.location.search).get("type");

    setAccountType(requestedType === "client" || inviteReturnUrl ? "client" : "team");
}


function initializeRegisterPage() {
    if (!registerForm) {
        return;
    }

    initializeAccountType();

    initPasswordToggles(registerForm);
    enableLiveValidation(registerForm, validateRegister, getRegisterValues);

    registerForm.addEventListener("submit", handleRegisterSubmit);

    document.querySelectorAll("[data-provider]").forEach((button) => {
        button.addEventListener("click", handleSocialClick);
    });

    initSocialProviders();
}


initializeRegisterPage();
