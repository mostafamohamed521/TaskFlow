/* ========================================
   PROFILE SERVICE FACADE
   Picks the real API implementation (services/api/) or the demo
   implementation (services/mock/) from js/data/api-config.js.
   Pages import this file, never the mock or api file directly.
======================================== */

import * as mock from "./mock/mock-profile-service.js";
import * as live from "./api/api-profile-service.js";
import { isApiMode } from "../api/client.js";

const impl = () => (isApiMode() ? live : mock);

export const validatePhoto = mock.validatePhoto;
export const preparePhoto = mock.preparePhoto;
export const saveProfile = (...args) => impl().saveProfile(...args);
