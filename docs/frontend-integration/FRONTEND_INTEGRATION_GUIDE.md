# Frontend integration guide

The real frontend (`frontend/`, plain HTML/CSS/ES modules, no build step) is now connected to the API for **sign-in,
registration, e-mail verification, password recovery, onboarding (workspace + team invitations), invitation links and
account settings**. All other workspace screens still run on built-in sample data. Per-page detail:
[FRONTEND_PAGE_STATUS.md](FRONTEND_PAGE_STATUS.md). Endpoint-by-endpoint contract: [FRONTEND_API_MAPPING.md](FRONTEND_API_MAPPING.md).

## Run everything locally

```bash
# 1. API (see ../deployment/LOCAL_SETUP.md for the database + user-secrets)
cd backend && dotnet run --project src/TaskFlow.Api          # http://localhost:5080

# 2. Frontend: serve the frontend/ folder as the web root (ES modules need http://)
cd frontend && python3 -m http.server 8000                    # or VS Code Live Server (port 5500)
```

Open <http://localhost:8000/pages/auth/login.html>.

- The development CORS list already contains `http://localhost:5500`, `http://127.0.0.1:5500`, `http://localhost:8000`, `http://127.0.0.1:8000`
  (`appsettings.Development.json`). Any other origin must be added to `Cors:AllowedOrigins`.
- **E-mails are not sent in development.** The confirmation, reset and invitation links are written to
  `backend/src/TaskFlow.Api/App_Data/dev-emails/*.txt`. Open the file and paste the link into the browser. The links point to
  the frontend pages (`App:FrontendBaseUrl` + the `*Path` settings, see below).
- Seeded accounts (`Seed:Enabled=true`): `owner@taskflow.local`, `admin@`, `member@`, `viewer@`, `client@` with the
  password you set in `Seed:DemoPassword`. Sign in with `owner@taskflow.local` to see a workspace straight away.
- To register a new account: register → open the e-mail file → follow the link → sign in → onboarding.

## The one switch: API mode or demo mode

`frontend/js/data/api-config.js`:

```js
useApi: true,                      // false = the original demo (no server, js/services/mock/*)
baseUrl: "http://localhost:5080",  // "" = same origin (frontend and API behind one host)
```

A page can override this before the module loads (`window.TASKFLOW_CONFIG = { apiBaseUrl, useApi }`). Demo mode is covered by
a test (`frontend/tests/run-demo-mode-test.mjs`): it signs in and creates a workspace without any network call.

## How it is wired

```
page (js/pages/**)  ──imports──▶  js/services/<name>-service.js   (facade: picks live or mock)
                                        ├─ js/services/api/api-<name>-service.js   → js/api/client.js → js/api/sdk/*  → /api/v1
                                        └─ js/services/mock/mock-<name>-service.js (original demo, unchanged)
```

| Facade | Live implementation does |
|---|---|
| `auth-service` | login/logout, register, verify e-mail, resend, forgot/reset password, session re-check (`revalidateSession`) |
| `workspace-service` | `POST /workspaces`; completes onboarding by pointing the cached session at the new workspace |
| `invitation-service` | previews and accepts/declines team and client invitation links; sends the onboarding invitations |
| `profile-service` | `PATCH /users/me`, preferences (time zone, language), avatar upload/remove |
| `security-service` | change password, request e-mail change (re-checks the current password) |
| `preferences-service` | theme/language/time zone/week start, 5 notification flags, account export built from the server |

Facts the pages rely on:

- **The session is the HttpOnly cookie `TaskFlow.Auth`.** The object kept in `sessionStorage`/`localStorage` (`tf:session`) is only a
  UI cache (name, e-mail, workspace, role). It never holds a token or a password, and `core/storage.js` still refuses such keys.
  "Remember me" moves the cache to `localStorage` and sends `rememberMe: true` (long-lived cookie).
- **CSRF**: the SDK fetches `/auth/csrf-token` and sends `X-XSRF-TOKEN` on every POST/PUT/PATCH/DELETE; login returns a fresh token.
- **Expired session**: a 401 on any call (except wrong-password/locked-account) clears the cache and redirects to
  `pages/auth/session-expired.html`. Pages that use the app shell (`initAppShell`) also re-check the session on load (`revalidateSession`).
- **Errors**: the API client turns `ApiError` into a plain `Error` whose message is the first field error or the server message, so the
  existing form helpers (`handleAsyncSubmit`, alerts) show it unchanged. 5xx shows a reference id.
- **Settings pages read synchronously from a local cache** (`modules/settings-state.js`). In API mode that cache is filled from the
  server at sign-in and on each app page load; saving writes to the server first and the cache second.
- **Roles and invitations**: the invited role comes from the server; the page never sends one when accepting.

## E-mail links → frontend pages

Set in `appsettings.json` (`App:*Path`, relative to `App:FrontendBaseUrl`, which must be the folder that contains `pages/`):

| E-mail | Link | Query |
|---|---|---|
| Confirm e-mail | `/pages/auth/email-verified.html` | `userId`, `token` |
| Reset password | `/pages/auth/reset-password.html` | `email`, `token` |
| Confirm e-mail change | `/pages/auth/confirm-email-change.html` (new page) | `userId`, `email`, `token` |
| Team invitation | `/pages/auth/accept-team-invitation.html` | `token` |
| Client invitation | `/pages/auth/accept-client-invitation.html` | `token` |

Production: `App__FrontendBaseUrl=https://app.example.com`, and either host the frontend and the API on the same site (e.g. `app.example.com` and
`api.example.com` share the registrable domain, so `SameSite=Lax` cookies work) or put both behind one origin and set `baseUrl: ""`.
`SameSite=None` (truly cross-site) needs HTTPS.

## Things to know about the delivered frontend

- The first upload had a Calendar app page as root `index.html` (anonymous visitors were redirected to a missing path). It is replaced by the real **landing page** from the second upload
  (`frontend/index.html`); the calendar stays at `pages/app/calendar/index.html`. The landing page uses the current gradient logo, like the other public pages.
- The second upload's 8 public pages (`pages/public/*`) have the same content as the ones already in the project; only the logo differed (older logo), so the project's versions were kept.
- `js/modules/milestones/milestone-validation.js` imported `isValidISODate` from `date-utils.js`, which did not export it, so the **Milestones page could not load**. I added
  that export (4 lines at the end of `date-utils.js`).
- The email-change dialog now has a "Current password" field (shown in API mode only) because the API re-checks the password.
- Seven broken links in app pages were fixed (`../dashboard.html` → `../dashboard/index.html` in reports and manual time entry, `gantt.html` → `../gantt/index.html`, `task-details.html` → `details.html`); `frontend/tests/check-links.mjs` now guards all 3,149 local links.
- Edited pages: register, verify-email, email-verified, reset-password, security (+html), account, data-privacy, invite-team, complete, plus `shell/menus.js`, `core/app-shell.js`, `pages/app/home.js`
  and `pages/clients/workflow.js` (sign-out is now awaited). All imports of the six services were repointed from `services/mock/*` to the facades; the mock files are untouched.

## Connecting the next screen

1. Pick the screen in [FRONTEND_PAGE_STATUS.md](FRONTEND_PAGE_STATUS.md) and read its endpoints in [FRONTEND_API_MAPPING.md](FRONTEND_API_MAPPING.md).
2. Add `js/services/api/api-<name>-service.js` with the same exports and return shapes the page already uses (map GUIDs, enums and dates there, not in the page).
3. Add the facade `js/services/<name>-service.js` and repoint the page's import.
4. Add the page's path to `CONNECTED_PATHS` in `js/shell/sample-data-banner.js` so the "sample data" banner disappears.
5. Extend `frontend/tests/fake-api.mjs` + `run-adapter-tests.mjs`, then run `frontend/tests/run-all.sh`.
