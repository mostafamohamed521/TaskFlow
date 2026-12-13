import { createApiClient } from './apiClient.js';
import { authApi } from './authApi.js';
import { userApi } from './userApi.js';
import { workspaceApi } from './workspaceApi.js';
import { projectApi } from './projectApi.js';
import { taskApi } from './taskApi.js';
import { kanbanApi } from './kanbanApi.js';
import { timeApi } from './timeApi.js';
import { calendarApi } from './calendarApi.js';
import { ganttApi } from './ganttApi.js';
import { reportApi } from './reportApi.js';
import { clientApi } from './clientApi.js';
import { clientPortalApi } from './clientPortalApi.js';
import { deliverableApi } from './deliverableApi.js';
import { notificationApi } from './notificationApi.js';
import { aiApi } from './aiApi.js';

export { ApiError, guardSubmit, showFieldErrors, describeError, CONTRACT_VERSION } from './apiClient.js';

/**
 * One-stop factory:
 *   import { createTaskFlowSdk } from './js/index.js';
 *   const api = createTaskFlowSdk({ baseUrl: window.TASKFLOW_CONFIG?.apiBaseUrl ?? '', onUnauthorized: () => location.assign('login.html') });
 */
export function createTaskFlowSdk(options = {}) {
  const client = createApiClient(options);
  return {
    client,
    auth: authApi(client),
    users: userApi(client),
    workspaces: workspaceApi(client),
    projects: projectApi(client),
    tasks: taskApi(client),
    kanban: kanbanApi(client),
    time: timeApi(client),
    calendar: calendarApi(client),
    gantt: ganttApi(client),
    reports: reportApi(client),
    clients: clientApi(client),
    portal: clientPortalApi(client),
    deliverables: deliverableApi(client),
    notifications: notificationApi(client),
    ai: aiApi(client),
  };
}
