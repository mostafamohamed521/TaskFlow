/* ========================================
   API CONFIG
   One switch between the real TaskFlow backend and the
   built-in demo (mock) services.

   useApi : true  -> pages talk to the ASP.NET Core API (cookie sign-in + CSRF)
            false -> pages keep using js/services/mock/* (no server needed)
   baseUrl: origin of the API, no trailing slash. The API must list the
            frontend origin in Cors:AllowedOrigins (see docs/frontend-integration).

   window.TASKFLOW_CONFIG.apiBaseUrl (optional) overrides baseUrl, and
   window.TASKFLOW_CONFIG.useApi = false forces demo mode for one page.
======================================== */

const override = (typeof window !== "undefined" && window.TASKFLOW_CONFIG) || {};

export const API_CONFIG = Object.freeze({
    useApi: override.useApi ?? true,
    baseUrl: (override.apiBaseUrl ?? "http://localhost:5080").replace(/\/$/, "")
});
