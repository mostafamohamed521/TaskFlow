/* ========================================
   INVITATION SERVICE FACADE
   Picks the real API implementation (services/api/) or the demo
   implementation (services/mock/) from js/data/api-config.js.
   Pages import this file, never the mock or api file directly.
======================================== */

import * as mock from "./mock/mock-invitation-service.js";
import * as live from "./api/api-invitation-service.js";
import { isApiMode } from "../api/client.js";

const impl = () => (isApiMode() ? live : mock);

export const INVITATION_STATES = mock.INVITATION_STATES;
export const getInvitation = (...args) => impl().getInvitation(...args);
export const acceptInvitation = (...args) => impl().acceptInvitation(...args);
export const declineInvitation = (...args) => impl().declineInvitation(...args);
export const createPendingInvitations = (...args) => impl().createPendingInvitations(...args);
