# Run the whole project (API + database + frontend), step by step

> Honest status: the API, the migration and the frontend↔API link have **never been run together** by me (the build environment had no NuGet and no
> SQL Server). The steps below are exact, and every command was checked against the repository files, but step 5 onward is the first real run.
> If something fails, [Troubleshooting](#troubleshooting) lists the likely causes.

## 0. What you need installed

| Tool | Version | Check | Why |
|---|---|---|---|
| .NET SDK | 10.0.100 or newer | `dotnet --version` | build and run the API |
| Docker Desktop | any recent | `docker --version` | SQL Server (skip if you already have SQL Server 2019+) |
| A static web server for the frontend | any | Python 3 (`python --version` / `py --version`) **or** VS Code + *Live Server* extension | serve `frontend/` over http (ES modules do not work from `file://`) |
| Node.js 20+ | optional | `node --version` | only for the automated checks |
| Chrome / Edge | recent | | the browser |

Apple-silicon Macs: the `mssql/server` image needs x86 emulation (Docker Desktop → Settings → *Use Rosetta*), or use Azure SQL Edge / a remote SQL Server.

## 1. Unzip and open a terminal in the project

```text
TaskFlow/
├── backend/    the API  (TaskFlow.slnx, src/, tests/, scripts/)
├── frontend/   the website (index.html, pages/, js/, css/)
└── docs/
```

All commands below say which folder to run them in.

## 2. Start SQL Server (Docker)

In `TaskFlow/backend`:

```bash
# macOS / Linux
cp example.env .env
# Windows PowerShell:  Copy-Item example.env .env
```

Open `backend/.env` and set `MSSQL_SA_PASSWORD` to your own **strong** password (8+ characters, upper + lower + digit + symbol, e.g. `Taskflow#2026Db`).
Avoid `"`, `'`, `$`, `\` and spaces in it. `.env` is git-ignored.

```bash
docker compose up -d sqlserver
docker compose ps          # wait until the container shows "healthy" (about 30-60 seconds the first time)
```

Using an existing SQL Server instead? Skip this step and use its connection string in step 3.

## 3. Give the API its secrets (never committed)

In `TaskFlow/backend/src/TaskFlow.Api`, using the **same SA password** you put in `.env`:

```bash
dotnet user-secrets set "ConnectionStrings:TaskFlow" "Server=localhost,1433;Database=TaskFlow_Dev;User Id=sa;Password=Taskflow#2026Db;TrustServerCertificate=True"
dotnet user-secrets set "Seed:DemoPassword" "Demo#12345"
```

- PowerShell: wrap each value in **double quotes** exactly as shown. In bash, if the password contains `!` use single quotes around the whole value.
- `Seed:DemoPassword` is the password of all five demo accounts (needs 8+ chars with upper, lower and a digit). Without it the demo data is **not** created.
- The database `TaskFlow_Dev` does not need to exist; the API creates it.

## 4. Restore, build and create the database migration (one time)

In `TaskFlow/backend` (needs internet for NuGet):

```bash
dotnet restore TaskFlow.slnx
dotnet build TaskFlow.slnx
./scripts/add-initial-migration.sh          # Windows PowerShell:  ./scripts/add-initial-migration.ps1
```

This installs `dotnet-ef`, creates `src/TaskFlow.Api/Data/Migrations/*_InitialCreate.cs` and `docs/database/sql/TaskFlow_InitialCreate.sql`. Do it **before the first run** so the
database is created by the migration (if you run first, Development falls back to `EnsureCreated`, and a migration added afterwards will not match that database: then drop `TaskFlow_Dev` and start again).

Optional but recommended, still in `backend`:

```bash
dotnet test tests/TaskFlow.UnitTests -c Release
dotnet test tests/TaskFlow.IntegrationTests -c Release      # SQLite fallback; see TESTING_GUIDE.md for the SQL Server leg
```

Report any failure: these suites were never executed with real packages.

## 5. Start the API

In `TaskFlow/backend`:

```bash
dotnet run --project src/TaskFlow.Api --launch-profile http
```

Wait for `Now listening on: http://localhost:5080`. On the first start it applies the migration and seeds the demo data. Check in a browser:

- <http://localhost:5080/health/live> → `Healthy`
- <http://localhost:5080/health/ready> → `Healthy` (database reachable)
- <http://localhost:5080/openapi/v1.json> → the API description

Use the **http** profile (not `https`): the frontend runs on http, and browsers do not send the sign-in cookie from an http page to an https API on another port.
Leave this terminal open.

## 6. Start the frontend

Open a **second** terminal in `TaskFlow/frontend` and pick one:

```bash
# A) Python (port 8000 is already allowed by the API's CORS list)
python3 -m http.server 8000          # Windows:  py -m http.server 8000

# B) VS Code: open the folder TaskFlow/frontend, right-click index.html → "Open with Live Server" (port 5500, also allowed)
```

The folder you serve **must be `frontend/`** (so that `/index.html` and `/pages/...` are at the root).

Open **<http://localhost:8000>** (or **<http://localhost:5500>**). Always write `localhost`, not `127.0.0.1`, for the page *and* the API: the sign-in cookie is only sent when both
use the same host name.

`frontend/js/data/api-config.js` already points to `http://localhost:5080` with `useApi: true`. Nothing to edit unless you change the API port.

## 7. First walk-through (what you should see)

1. **Landing page** `/` → click **Log In**.
2. **Demo account:** `owner@taskflow.local` + your `Seed:DemoPassword` → you land on the workspace dashboard of *TaskFlow Demo Studio*.
   All 90 interactive pages across workspaces, projects, tasks, Kanban, clients, client portal, milestones, task templates, scheduling, time tracking, reports, notifications, search, onboarding, and settings are wired to the ASP.NET Core API (`js/data/api-config.js` with `useApi: true`; see [FRONTEND_PAGE_STATUS.md](../frontend-integration/FRONTEND_PAGE_STATUS.md)).
   Always use `localhost` (never `127.0.0.1`) for both frontend (`http://localhost:5500`) and API (`http://localhost:5080`), otherwise the SameSite/antiforgery cookie check rejects unsafe requests.

### Quick Windows LocalDB start (without Docker)

You can run the full stack against SQL Server LocalDB with:

```powershell
cd backend\src\TaskFlow.Api
dotnet user-secrets set "ConnectionStrings:TaskFlow" "Server=(localdb)\MSSQLLocalDB;Database=TaskFlow_Dev;Trusted_Connection=True;TrustServerCertificate=True"
dotnet user-secrets set "Seed:DemoPassword" "<Strong-12+-Char-Password>"
cd ..\..\..
.\backend\scripts\start-localdb.ps1
```

For real Gmail SMTP verification/reset/invitation e-mails in Development, see [GMAIL_SMTP.md](GMAIL_SMTP.md). For production deployment, review [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md).
3. **Settings → Profile:** change your job title, save, reload: the value comes back from the server (check also in `AspNetUsers`/`Users` table).
4. **Settings → Security:** change the password (current + new) → success; sign out and sign in with the new one.
5. **Register a new user:** `/pages/auth/register.html` → submit. No e-mail is sent in development: open `backend/src/TaskFlow.Api/App_Data/dev-emails/` and open the newest `.txt`.
   Copy its link (it starts with `http://localhost:5500/pages/auth/email-verified.html?...`).
   **If you serve the frontend on 8000**, replace `5500` with `8000` in the pasted link (or set `App:FrontendBaseUrl`, see below).
6. After "Email verified" click **Sign In** → onboarding (choose type → create workspace → invite team → complete).
7. **Invite a teammate** in onboarding or the Team screen; the invitation e-mail also lands in `dev-emails/`. Open its link in a private window, register/sign in with that e-mail address and accept.
8. **Client account:** `client@taskflow.local` → client portal (sample data in the UI for now).

### Make the e-mail links match your frontend port

The default in `appsettings.Development.json` is `App:FrontendBaseUrl = http://localhost:5500`. To use port 8000 permanently:

```bash
cd backend/src/TaskFlow.Api
dotnet user-secrets set "App:FrontendBaseUrl" "http://localhost:8000"
```

then restart the API. (The frontend folder must be the web root, as in step 6.)

## 8. Stop and reset

```bash
# stop the API and the frontend server with Ctrl+C
cd backend
docker compose stop sqlserver          # keep the data
docker compose down -v                  # DELETE the database volume (full reset)
```

To re-create only the demo data: delete the `TaskFlow_Dev` database (or `docker compose down -v`), then start the API again.

## Automated checks (optional)

```bash
cd backend && ./scripts/verify.sh            # restore, build, unit + integration tests, migrations list, SDK contract, frontend checks
frontend/tests/run-all.sh                    # frontend only (Node; the Chrome step needs python playwright + Chrome, else it is skipped)
```

## Verify that everything works (checklist)

Do these in order; stop at the first step that fails and use the Troubleshooting table.

1. **API alive**: open <http://localhost:5080/health/live> (and `/health/ready`, which also checks the database). Both must answer `Healthy`.
2. **API description**: open <http://localhost:5080/openapi/v1.json> (Development only). It must return a JSON document listing the routes of all feature groups (auth, workspaces, projects, tasks, kanban, time, calendar, gantt, reports, clients, deliverables, client-portal, ...).
3. **Backend tests**: `cd backend && ./scripts/verify.sh`. Expect restore, build, unit + integration tests green. (This is the first real run of the C# code - report any compile error you see.)
4. **Frontend checks (no server needed)**: `frontend/tests/run-all.sh`. Expect `FRONTEND CHECKS COMPLETED`. The last step needs `pip install playwright` and Chrome; without them it is skipped.
5. **Sign in** at <http://localhost:8000/pages/auth/login.html> with a seeded demo account (password = your `Seed:DemoPassword`). The API log must show `POST /api/v1/auth/login 200`.
6. **Walk the connected areas** (each should show data from SQL Server, no yellow *sample data* banner):
   - Workspaces -> projects -> create a project, open it.
   - Tasks -> create a task, edit it, add a checklist item and a comment, change its status.
   - Kanban board -> drag a card to another column, reload: it stays there.
   - Time tracking -> start the timer, pause, stop; add a manual entry; open Reports.
   - Calendar -> create an event; Gantt -> open a project, add a dependency.
   - Dashboard -> numbers match what you created.
   - Settings -> change the profile name and reload.
7. **Pages that are still sample data** (expected, they show the yellow banner): the 16 Clients pages, the 11 Client Portal pages, Team, Scheduling -> Milestones, Task templates, and three onboarding steps. See `docs/KNOWN_GAPS.md`.
8. **Security spot-checks**: browser dev tools -> Application: no token in `localStorage`/`sessionStorage` (auth is the HttpOnly cookie `TaskFlow.Auth`); a POST without the `X-XSRF-TOKEN` header returns `400 csrf_invalid`.

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Browser console: *blocked by CORS policy* | The page origin is not in `Cors:AllowedOrigins`. Allowed in Development: `localhost` and `127.0.0.1` on ports 5500 and 8000. Another port: `dotnet user-secrets set "Cors:AllowedOrigins:0" "http://localhost:3000"`, restart the API. |
| Login says it cannot reach the server | API not running, or wrong port. Check <http://localhost:5080/health/live>. If the API uses another port, edit `baseUrl` in `frontend/js/data/api-config.js`. |
| Login succeeds, then you are sent to "session expired" right away | Cookie not sent: page and API use different host names (`127.0.0.1` vs `localhost`), or the API runs with the `https` profile. Use `http://localhost:…` for both. |
| `400 csrf_invalid` on every POST | The page was opened from `file://` or a different origin than the one that fetched the token. Serve `frontend/` over http as in step 6 and hard-reload (Ctrl+F5). |
| Login: "Please confirm your e-mail" | Registered accounts must verify first: open the link from `App_Data/dev-emails/`. The seeded demo accounts are already confirmed. |
| Demo accounts do not exist | `Seed:DemoPassword` was not set (the API logs *"skipping demo data"*), or its password is too weak. Set it (step 3), delete the database, restart. |
| API fails at start: *No EF Core migrations exist* | You are not in Development mode (`ASPNETCORE_ENVIRONMENT`) and the migration was not created. Run step 4. |
| API fails at start: connection / login failed | SQL Server container not healthy yet, wrong password in the user-secret, or the password has characters your shell changed. Re-set the secret (step 3) and check `docker compose ps`. |
| `dotnet ef` not found | Run `./scripts/add-initial-migration.sh` (it installs it) and make sure `~/.dotnet/tools` is on `PATH`. |
| Port 5080 or 8000 already in use | Stop the other program, or change `applicationUrl` in `Properties/launchSettings.json` / the server port, and update `baseUrl` + CORS accordingly. |
| E-mail link opens a 404 | The link host/port is not where the frontend runs, or the frontend was served from the repository root instead of `frontend/`. See step 7 *Make the e-mail links match*. |
| Pages show fonts in a plain system font | Google Fonts could not be loaded (offline). Cosmetic only. |
