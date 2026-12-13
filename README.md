> **AI + n8n update:** See [`docs/ai-n8n/README_SETUP_AR.md`](docs/ai-n8n/README_SETUP_AR.md) for setup, security, endpoints and verification notes.

# TaskFlow

**Plan · Organize · Achieve.** Multi-workspace productivity platform (DEPI Full Stack .NET graduation project):
workspaces, projects, tasks and Kanban, time tracking, calendar, Gantt, reports, clients, a client portal and
deliverable reviews.

> **Verification status — read this first.**
> This source was produced in an environment where **NuGet (api.nuget.org) and SQL Server were not reachable**.
> - The whole API, unit tests and integration tests were **type-checked** with the .NET 10 SDK against stub declarations of the NuGet APIs (0 errors, 0 warnings).
> - The **135 unit test cases were executed** with a minimal xUnit-compatible runner: all pass. They were not run under real xUnit.
> - The integration tests (61 methods, all 159 routes) were **written and compiled, but not executed**.
> - **No EF Core migration exists yet.** Generate it with one command (`backend/scripts/add-initial-migration.sh`). In Development, startup falls back to `EnsureCreated` until you do.
> - **Frontend (now included in `frontend/`).** 17 of its 102 pages are wired to this API (sign-in, registration, e-mail verification, password recovery, onboarding, invitation links, account settings). They were checked against an in-memory fake of the API and, for the main flows, in Chrome, **never against the running ASP.NET server**. The other 69 app pages still show built-in **sample data** (a banner says so in API mode). See [`docs/frontend-integration/FRONTEND_INTEGRATION_GUIDE.md`](docs/frontend-integration/FRONTEND_INTEGRATION_GUIDE.md) and [`FRONTEND_PAGE_STATUS.md`](docs/frontend-integration/FRONTEND_PAGE_STATUS.md).
>
> - **Restructured** into `backend/` + feature folders: see [`docs/RESTRUCTURING_REPORT.md`](docs/RESTRUCTURING_REPORT.md). `UI/` and `.qodo/` are intentionally empty.
>
> Full details: [`docs/testing/TEST_RESULTS.md`](docs/testing/TEST_RESULTS.md) and [`docs/KNOWN_GAPS.md`](docs/KNOWN_GAPS.md).

## Stack

ASP.NET Core Web API on **.NET 10** (C# 14), **EF Core 10 + SQL Server**, **ASP.NET Core Identity** (GUID keys) with
**HttpOnly cookie** authentication, antiforgery (CSRF) for every unsafe request, built-in rate limiting, OpenAPI. It is one
modular monolith with one `TaskFlowDbContext`. There is no JWT and no SPA framework.

```
TaskFlow/
├── backend/
│   ├── TaskFlow.slnx  Directory.Build.props  global.json  docker-compose.yml  example.env
│   ├── src/TaskFlow.Api/            Program.cs, Common/, Data/, Infrastructure/, Features/<16 features>/{Controllers,DTOs,Entities,Interfaces,Services,Rules,Mapping}
│   ├── tests/TaskFlow.UnitTests/    xUnit – role matrix, Kanban ordering, timers, state machines, file safety, validation
│   ├── tests/TaskFlow.IntegrationTests/  WebApplicationFactory – auth, CSRF, tenancy, roles, invites, Kanban, timers, reports, portal
│   ├── frontend-api-sdk/            Vanilla JS SDK, example pages, contract test (handoff kit, NOT the real UI)
│   ├── scripts/                     add-initial-migration, export-openapi, verify, route_inventory
│   └── tools/offline-verification/  compile/run harness for machines without NuGet
├── docs/                            architecture/ api/ database/ frontend-integration/ testing/ deployment/ + RESTRUCTURING_REPORT.md
├── frontend/                        the TaskFlow HTML/CSS/JS frontend (no build step) + js/api (SDK + client) + js/services (facades, api/, mock/) + tests/
├── UI/   .qodo/                     empty placeholders (copy the designs and Qodo settings here)
└── README.md
```

## Prerequisites

- .NET SDK **10.0.100+** (`dotnet --info`)
- SQL Server 2019+ (or `docker compose up -d sqlserver` with the free Developer edition)
- Node 20+ (SDK contract check and frontend checks); Python 3 only to serve the frontend (any static server works)
- Network access to NuGet for the first restore

## Quick start (local development)

```bash
cd backend
# 1. Database
cp example.env .env                       # set MSSQL_SA_PASSWORD (git-ignored)
docker compose up -d sqlserver

# 2. Secrets (never commit them)
cd src/TaskFlow.Api
dotnet user-secrets set "ConnectionStrings:TaskFlow" "Server=localhost,1433;Database=TaskFlow_Dev;User Id=sa;Password=<pwd>;TrustServerCertificate=True"
dotnet user-secrets set "Seed:DemoPassword" "<choose a demo password, e.g. 8+ chars upper/lower/digit>"
cd ../..

# 3. Restore, build, create the initial migration (one time), run
dotnet restore TaskFlow.slnx
dotnet build TaskFlow.slnx
./scripts/add-initial-migration.sh        # or scripts/add-initial-migration.ps1 on Windows
dotnet run --project src/TaskFlow.Api      # http://localhost:5080
```

With `Database:ApplyMigrationsOnStartup=true` (the Development example), the database is migrated on start. With
`Seed:Enabled=true` plus a `Seed:DemoPassword`, the demo data is created:

| Account | Role |
|---|---|
| owner@taskflow.local | Workspace Owner of "TaskFlow Demo Studio" |
| admin@taskflow.local | Admin |
| member@taskflow.local | Member (Editor on "Website Redesign") |
| viewer@taskflow.local | Viewer |
| client@taskflow.local | Client portal user (Nile Coffee Co.) |

All demo accounts use the password you put in `Seed:DemoPassword`. No password is stored in the repository.

- OpenAPI JSON: `GET /openapi/v1.json` (Development, or `OpenApi:Enabled=true`)
- Health: `GET /health/live`, `GET /health/ready` (database connectivity)
- Request samples: [`backend/src/TaskFlow.Api/TaskFlow.Api.http`](backend/src/TaskFlow.Api/TaskFlow.Api.http)
- Development e-mails are **not sent**. They are written to `backend/src/TaskFlow.Api/App_Data/dev-emails/*.txt`, which holds the confirmation and invitation links. The log line shows only a masked address.

## Run the frontend against the API

Complete walk-through (SQL Server, secrets, migration, API, frontend, first login, troubleshooting): [docs/deployment/RUN_FULL_PROJECT.md](docs/deployment/RUN_FULL_PROJECT.md).

```bash
cd frontend && python3 -m http.server 8000     # then open http://localhost:8000/pages/auth/login.html
```

API mode is on by default (`frontend/js/data/api-config.js`: `useApi: true`, `baseUrl: http://localhost:5080`). Set `useApi: false` to run the original
no-server demo. Development e-mails (verification, reset, invitations) are files in `App_Data/dev-emails/`. Full guide:
[docs/frontend-integration/FRONTEND_INTEGRATION_GUIDE.md](docs/frontend-integration/FRONTEND_INTEGRATION_GUIDE.md).

## Calling the API from a browser (cookies and CSRF)

1. `GET /api/v1/auth/csrf-token` → `data.token` (also sets the antiforgery cookie).
2. Send `X-XSRF-TOKEN: <token>` on every POST/PUT/PATCH/DELETE, with `credentials: 'include'`.
3. `POST /api/v1/auth/login` returns a **new** `csrfToken` bound to the session. Use it from then on.

Same-origin hosting is simplest. For separate dev servers, list the exact page origin in `Cors:AllowedOrigins`. See
[`docs/frontend-integration/FRONTEND_API_MAPPING.md`](docs/frontend-integration/FRONTEND_API_MAPPING.md) and [`backend/frontend-api-sdk/README.md`](backend/frontend-api-sdk/README.md).

## Tests

```bash
cd backend
dotnet test tests/TaskFlow.UnitTests -c Release
dotnet test tests/TaskFlow.IntegrationTests -c Release           # SQLite fallback (relational approximation)
TASKFLOW_TEST_SQLSERVER="Server=localhost,1433;User Id=sa;Password=<pwd>;TrustServerCertificate=True" \
  dotnet test tests/TaskFlow.IntegrationTests -c Release         # real SQL Server: a unique database per test class, dropped afterwards
./scripts/verify.sh                                              # everything, including the SDK contract check and the frontend checks
../frontend/tests/run-all.sh                                     # frontend only (Node; the Chrome check needs python playwright)
```

## Configuration reference

| Key (env var form) | Purpose | Default |
|---|---|---|
| `ConnectionStrings__TaskFlow` | SQL Server connection | — (required) |
| `App__FrontendBaseUrl` | Base URL for links in e-mails (the folder that contains `pages/`) | `https://app.example.com` |
| `App__ConfirmEmailPath` etc. | Frontend page each e-mail link opens | `/pages/auth/email-verified.html` … (see the guide) |
| `Cors__AllowedOrigins__0..n` | Exact browser origins allowed with credentials | none (same-origin) |
| `Security__CookieSecurePolicy` | `Always` (prod) / `SameAsRequest` (local http) | `Always` |
| `Security__CookieSameSite` | `Lax` / `Strict` / `None` (cross-site, forces Secure) | `Lax` |
| `Security__RequireConfirmedEmail` | Block sign-in until e-mail confirmed | `true` |
| `Security__AuthRequestsPerMinute` / `GlobalRequestsPerMinute` | Rate limits (per IP / per user) | 10 / 600 |
| `Security__UseForwardedHeaders` | Honour X-Forwarded-* behind a proxy | `false` |
| `Security__DataProtectionKeysPath` | Persist cookie keys (multi-instance) | in-memory/profile |
| `Email__Mode` | `Smtp` / `DevelopmentSink` / `Disabled` | `Smtp` |
| `Email__Smtp__Host/Port/Username/Password` | SMTP relay | — |
| `FileStorage__RootPath` | Private upload folder (outside wwwroot) | `App_Data/uploads` |
| `Database__ApplyMigrationsOnStartup` | Run migrations at startup | `false` |
| `Seed__Enabled` / `Seed__DemoPassword` | Demo data | `false` / — |
| `OpenApi__Enabled` | Serve `/openapi/v1.json` outside Development | `false` |

More: [docs/README.md](docs/README.md) (documentation index) · local setup: [docs/deployment/LOCAL_SETUP.md](docs/deployment/LOCAL_SETUP.md).
