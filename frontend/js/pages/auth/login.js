/* ========================================
   LOGIN PAGE
======================================== */

import {
    getHomeRouteFor,
    signIn,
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

import { handleAsyncSubmit } from "../../modules/form-state.js";
import { initPasswordToggles } from "../../modules/password-visibility.js";


const loginForm = document.querySelector("#login-form");
const alertElement = document.querySelector("#login-alert");
const twoFactorForm = document.querySelector("#two-factor-form");
const twoFactorAlert = document.querySelector("#two-factor-alert");
const twoFactorBack = document.querySelector("#two-factor-back");
const googleSection = document.querySelector("#google-signin-section");
const googleButton = document.querySelector("#google-signin-button");

let pendingTwoFactor = null;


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


function navigateAfterLogin(session) {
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

    navigateAfterLogin(result);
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
        navigateAfterLogin(session);
    },
    loadingText: "Verifying...",
    alertElement: twoFactorAlert
}) : null;


async function initExternalProviders() {
    if (!isApiMode() || !googleSection || !googleButton) return;
    try {
        const providers = await call((api) => api.auth.externalProviders());
        if (providers?.googleEnabled) {
            const safeRedirect = getSafeRedirectUrl() || "/pages/app/dashboard/index.html";
            const apiRoot = (getApiBaseUrl() || "").replace(/\/+$/, "");
            googleButton.href = `${apiRoot}/auth/external/google/challenge?returnUrl=${encodeURIComponent(safeRedirect)}`;
            googleSection.hidden = false;
        }
    } catch {
        /* External login optional */
    }
}


function initializeLoginPage() {
    if (!loginForm) {
        return;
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
