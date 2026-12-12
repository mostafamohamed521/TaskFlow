/* ========================================
   AUTH SERVICE FACADE
   Picks the real API implementation (services/api/) or the demo
   implementation (services/mock/) from js/data/api-config.js.
   Pages import this file, never the mock or api file directly.
======================================== */

import * as mock from "./mock/mock-auth-service.js";
import * as live from "./api/api-auth-service.js";
import { isApiMode } from "../api/client.js";

const impl = () => (isApiMode() ? live : mock);

export const getSession = mock.getSession;
export const getHomeRouteFor = mock.getHomeRouteFor;
export const getPendingRegistration = mock.getPendingRegistration;
export const maskEmail = mock.maskEmail;
export const updateSession = (...args) => impl().updateSession(...args);
export const signOut = (...args) => impl().signOut(...args);
export const signIn = (...args) => impl().signIn(...args);
export const verifyTwoFactor = (...args) => (isApiMode() ? live.verifyTwoFactor(...args) : Promise.reject(new Error("2FA is only supported in API mode.")));
export const register = (...args) => impl().register(...args);
export const resendVerificationEmail = (...args) => impl().resendVerificationEmail(...args);
export const verifyEmailToken = (...args) => impl().verifyEmailToken(...args);
export const requestPasswordReset = (...args) => impl().requestPasswordReset(...args);
export const checkResetLink = (...args) => impl().checkResetLink(...args);
export const resetPassword = (...args) => impl().resetPassword(...args);

/** Re-checks the session with the server (API mode) so an expired cookie sends the user to "session expired". */
export const restoreSession = () => (isApiMode() ? live.restoreSession() : Promise.resolve(mock.getSession()));
export const revalidateSession = () => (isApiMode() ? live.revalidateSession() : Promise.resolve(mock.getSession()));
