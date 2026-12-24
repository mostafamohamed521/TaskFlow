/* ========================================
   LOGIN PAGE
======================================== */

import {
    getHomeRouteFor,
    signIn,
    signOut,
    verifyTwoFactor
} from "../../services/auth-service.js";

import { call, getApiBaseUrl, isApiMode } from "../../api/client.js";
import { navigateTo } from "../../core/paths.js";
import { getOnboardingResumeRoute } from "../onboarding/onboarding-state.js";

import {
    applyFormErrors,
    enableLiveValidation,
    validateEmailField
} from "../../modules/form-validation.js";

import { handleAsyncSubmit, showFormAlert } from "../../modules/form-state.js";
import { initPasswordToggles } from "../../modules/password-visibility.js";


const loginForm = document.querySelector("#login-form");
const alertElement = document.querySelector("#login-alert");
const twoFactorForm = document.querySelector("#two-factor-form");
const twoFactorAlert = document.querySelector("#two-factor-alert");
const twoFactorBack = document.querySelector("#two-factor-back");
const googleSection = document.querySelector("#google-signin-section");
const googleButton = document.querySelector("#google-signin-button");

let pendingTwoFactor = null;

/* The dedicated Client Portal sign-in page (pages/client-portal/login.html). */
const isClientLogin = document.body.hasAttribute("data-client-login");


function getSafeRedirectUrl() {
    const params = new URLSearchParams(window.location.search);
    const raw = (params.get("returnUrl") || params.get("redirect") || "").trim();
    if (!raw) return null;
    try {
        const resolved = new URL(raw, window.location.origin);
        if (resolved.origin !== window.location.origin) return null;
        if (!/^https?:$/.test(resolved.protocol)) return null;
        return resolved.pathname + resolved.search + resolved.hash;
    } catch {
        return null;
    }
}


async function navigateAfterLogin(session) {
    if (isClientLogin && session.workspaceType !== "client") {
        /* This entrance is for client accounts only: do not leave a workspace session behind. */
        try { await signOut(); } catch { /* nothing to clean up */ }
        throw new Error("This sign in is for client accounts. Use the workspace sign in if you are part of a team.");
    }

    const safeRedirect = getSafeRedirectUrl();
    if (safeRedirect) {
        window.location.assign(safeRedirect);
        return;
    }
    const hasDestination = session.workspace || session.workspaceType === "client";

    /* New accounts continue onboarding where they left off. */
    navigateTo(hasDestination ? getHomeRouteFor(session) : getOnboardingResumeRoute());
}


function getLoginValues() {
    return {
        email: loginForm.elements.email.value.trim(),
        password: loginForm.elements.password.value,
        remember: loginForm.elements.remember.checked
    };
}


function validateLogin(values) {
    const errors = {};
    const emailError = validateEmailField(values.email);

    if (emailError) {
        errors.email = emailError;
    }

    if (!values.password) {
        errors.password = "Password is required.";
    }

    return errors;
}


async function submitLogin() {
    const result = await signIn(getLoginValues());

    if (result?.requiresTwoFactor) {
        pendingTwoFactor = {
            twoFactorToken: result.twoFactorToken,
            remember: result.remember
        };
        loginForm.hidden = true;
        if (googleSection) googleSection.hidden = true;
        twoFactorForm.hidden = false;
        twoFactorForm.elements.code.focus();
        return;
    }

    await navigateAfterLogin(result);
}


function handleLoginSubmit(event) {
    event.preventDefault();

    const values = getLoginValues();

    if (!applyFormErrors(loginForm, validateLogin(values))) {
        return;
    }

    runSubmit();
}


const runSubmit = handleAsyncSubmit(loginForm, {
    onSubmit: submitLogin,
    loadingText: "Signing in...",
    alertElement
});


const runTwoFactorSubmit = twoFactorForm ? handleAsyncSubmit(twoFactorForm, {
    onSubmit: async () => {
        if (!pendingTwoFactor) {
            throw new Error("Sign in with your email and password first.");
        }
        const code = twoFactorForm.elements.code.value.trim();
        if (!code) {
            throw new Error("Enter your verification code.");
        }
        const session = await verifyTwoFactor({
            twoFactorToken: pendingTwoFactor.twoFactorToken,
            code,
            isRecoveryCode: twoFactorForm.elements.isRecoveryCode.checked,
            rememberDevice: twoFactorForm.elements.rememberDevice.checked,
            remember: pendingTwoFactor.remember
        });
        pendingTwoFactor = null;
        await navigateAfterLogin(session);
    },
    loadingText: "Verifying...",
    alertElement: twoFactorAlert
}) : null;


async function initExternalProviders() {
    if (!isApiMode() || !googleSection || !googleButton) return;
    try {
        const providers = await call((api) => api.auth.externalProviders());
        if (providers?.googleEnabled) {
            const apiRoot = (getApiBaseUrl() || "").replace(/\/+$/, "");
            googleButton.href = `${apiRoot}/api/v1/auth/external/google/challenge`;
            googleSection.hidden = false;
        }
    } catch {
        /* External login optional */
    }
}


/* Errors sent back by the API after a Google sign-in redirect (?error=code). */
const EXTERNAL_ERRORS = {
    external_failed: "Google sign-in could not be completed. Please try again.",
    email_not_verified: "Your Google e-mail address is not verified, so it cannot be used to sign in.",
    external_link_required: "An account with this e-mail already exists. Sign in with your password, then link Google in Security settings.",
    external_auth_disabled: "Google sign-in is not available right now.",
    invalid_credentials: "This account is unavailable."
};


function showExternalError() {
    const code = new URLSearchParams(window.location.search).get("error");

    if (code) {
        showFormAlert(alertElement, EXTERNAL_ERRORS[code] || "Sign-in could not be completed. Please try again.");
    }
}


function initializeLoginPage() {
    if (!loginForm) {
        return;
    }

    showExternalError();

    if (isClientLogin && !isApiMode()) {
        document.querySelector("#portal-demo-hint")?.removeAttribute("hidden");
    }

    initPasswordToggles(loginForm);
    enableLiveValidation(loginForm, validateLogin, getLoginValues);
    loginForm.addEventListener("submit", handleLoginSubmit);

    if (twoFactorForm && runTwoFactorSubmit) {
        twoFactorForm.addEventListener("submit", (event) => {
            event.preventDefault();
            runTwoFactorSubmit();
        });
        twoFactorBack?.addEventListener("click", () => {
            pendingTwoFactor = null;
            twoFactorForm.reset();
            twoFactorForm.hidden = true;
            loginForm.hidden = false;
            loginForm.elements.password.value = "";
            loginForm.elements.password.focus();
        });
    }

    initExternalProviders();
}


initializeLoginPage();
