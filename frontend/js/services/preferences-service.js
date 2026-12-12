/* ========================================
   PREFERENCES SERVICE FACADE
   Picks the real API implementation (services/api/) or the demo
   implementation (services/mock/) from js/data/api-config.js.
   Pages import this file, never the mock or api file directly.
======================================== */

import * as mock from "./mock/mock-preferences-service.js";
import * as live from "./api/api-preferences-service.js";
import { isApiMode } from "../api/client.js";

const impl = () => (isApiMode() ? live : mock);

export const toCsv = mock.toCsv;
export const downloadFile = mock.downloadFile;
export const saveSection = (...args) => impl().saveSection(...args);
export const buildExport = (...args) => impl().buildExport(...args);
export const exportAccountData = (...args) => impl().exportAccountData(...args);
export const clearSavedSettings = (...args) => impl().clearSavedSettings(...args);
export const deleteLocalAccount = (...args) => impl().deleteLocalAccount(...args);
