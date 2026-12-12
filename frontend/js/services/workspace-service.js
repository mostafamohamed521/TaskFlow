/* ========================================
   WORKSPACE SERVICE FACADE
   Picks the real API implementation (services/api/) or the demo
   implementation (services/mock/) from js/data/api-config.js.
   Pages import this file, never the mock or api file directly.
======================================== */

import * as mock from "./mock/mock-workspace-service.js";
import * as live from "./api/api-workspace-service.js";
import { isApiMode } from "../api/client.js";

const impl = () => (isApiMode() ? live : mock);

export const createWorkspace = (...args) => impl().createWorkspace(...args);
export const completeOnboarding = (...args) => impl().completeOnboarding(...args);
export const getCompletedWorkspace = (...args) => impl().getCompletedWorkspace(...args);
