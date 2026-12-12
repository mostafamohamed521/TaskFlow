/* ========================================
   SECURITY SERVICE FACADE
   Picks the real API implementation (services/api/) or the demo
   implementation (services/mock/) from js/data/api-config.js.
   Pages import this file, never the mock or api file directly.
======================================== */

import * as mock from "./mock/mock-security-service.js";
import * as live from "./api/api-security-service.js";
import { isApiMode } from "../api/client.js";

const impl = () => (isApiMode() ? live : mock);

export const changePassword = (...args) => impl().changePassword(...args);
export const requestEmailChange = (...args) => impl().requestEmailChange(...args);
export const resendEmailVerification = (...args) => impl().resendEmailVerification(...args);
export const getPendingEmail = (...args) => impl().getPendingEmail(...args);
