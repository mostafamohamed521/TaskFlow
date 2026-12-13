# TaskFlow Vanilla JS API SDK

A dependency-free ES-module client for the TaskFlow API, with example pages.

> **This is the single source of the SDK, not the TaskFlow frontend.** The frontend in `../../frontend` uses a copy of `js/`
> (`frontend/js/api/sdk`, refreshed with `backend/scripts/sync-frontend-sdk.sh`). 17 of its pages are wired through this SDK; see
> `docs/frontend-integration/`. The `integration-examples/` pages are standalone demos and are not part of the TaskFlow UI.

## Files

```
js/apiClient.js          fetch wrapper: cookies, CSRF bootstrap + retry, JSON/FormData, ApiError, timeouts, AbortController,
                         loading hook, guardSubmit (duplicate-submit protection), showFieldErrors, describeError
js/index.js              createTaskFlowSdk(options) → { auth, users, workspaces, projects, tasks, kanban, time, calendar,
                         gantt, reports, clients, portal, deliverables, notifications, client }
js/authApi.js  userApi.js  workspaceApi.js  projectApi.js  taskApi.js  kanbanApi.js  timeApi.js
js/calendarApi.js  ganttApi.js  reportApi.js  clientApi.js  clientPortalApi.js  deliverableApi.js  notificationApi.js
integration-examples/    auth, workspaces+projects, kanban drag-and-drop, timer+timesheet, clients+deliverables+portal,
                         dashboard+reports+search (illustrative pages using the TaskFlow palette)
contract-tests/check-sdk-contract.mjs   verifies every SDK call hits an existing controller route (+ OpenAPI if exported)
```

The full screen-by-screen table is in [`docs/frontend-integration/FRONTEND_API_MAPPING.md`](../../docs/frontend-integration/FRONTEND_API_MAPPING.md).

## Usage

```html
<script>window.TASKFLOW_CONFIG = { apiBaseUrl: '' };</script>  <!-- or copy integration-examples/config.example.js -->
<script type="module">
  import { createTaskFlowSdk, guardSubmit, showFieldErrors, describeError } from './js/index.js';
  const api = createTaskFlowSdk({
    baseUrl: window.TASKFLOW_CONFIG.apiBaseUrl,
    onUnauthorized: () => location.assign('login.html'),
    onForbidden: () => document.body.classList.add('access-denied'),
  });

  const session = await api.auth.currentSession();          // null when signed out
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    guardSubmit(form, async () => {
      try { await api.workspaces.create({ name: form.name.value, type: 'Team', timeZone: 'Africa/Cairo', currency: 'EGP' }); }
      catch (err) { if (!showFieldErrors(form, err)) alert(describeError(err)); }
    });
  });
</script>
```

- Every function returns the envelope's `data` (paged lists: `{ items, page, pageSize, totalCount, totalPages, hasNextPage, hasPreviousPage }`).
- Errors are `ApiError` with `status`, `code`, `message`, `errors` (field map), `traceId`.
- Every function accepts a final `opts` argument: `{ signal }` for cancellation (e.g. search-as-you-type).
- Nothing is stored in `localStorage`. The auth cookie is HttpOnly and the CSRF token lives in memory.

## Running the examples

1. Run the API (see the root README). For the simplest setup, serve this folder from the same origin as the API (a reverse proxy), or:
2. Serve `frontend-api-sdk/` with any static server on `http://localhost:5500`, set `Cors:AllowedOrigins=["http://localhost:5500"]` and `Security:CookieSecurePolicy=SameAsRequest` in the API, and copy `integration-examples/config.example.js` to `config.js` with `apiBaseUrl: 'http://localhost:5080'`.
3. Open `integration-examples/auth.html`. Register, then open the dev e-mail file in `backend/src/TaskFlow.Api/App_Data/dev-emails/` and follow the link (set `App:ConfirmEmailPath` to `/integration-examples/auth.html` to land on the example page). Sign in and continue with the other pages.

## Checks

```bash
node contract-tests/check-sdk-contract.mjs        # SDK paths/methods vs controller routes (and docs/openapi.v1.json if present)
for f in js/*.js; do node --check "$f"; done
```
