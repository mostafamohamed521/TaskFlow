# Architecture

## Shape

One ASP.NET Core Web API project (`backend/src/TaskFlow.Api`), one EF Core context (`TaskFlowDbContext`, derived from
`IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>`), and SQL Server. The code is organised as a **modular
monolith**: each business area lives in `Features/<Name>` with its entities, DTOs, service and controller. Cross-cutting
concerns live in `Common/` and `Infrastructure/`.

```
backend/src/TaskFlow.Api
├── Program.cs                         ~50 lines: logging, limits, service groups, pipeline, endpoints, DB init
├── Common/
│   ├── Authorization/                 PermissionRules (pure role matrix), AccessService (SQL-backed checks), CsrfProtectionFilter
│   ├── Controllers/                   ApiControllerBase: [ApiController][Authorize], envelope helpers, route prefix api/v1
│   ├── Exceptions/                    AppException hierarchy (400/401/403/404/409/422) + DB unique-violation classifier
│   ├── Extensions/                    ServiceCollectionExtensions (DI groups), WebApplicationExtensions (pipeline/endpoints/DB init), concurrency helpers
│   ├── Interfaces/                    ICurrentUser, IHasRowVersion, IHasTimestamps
│   ├── Middleware/                    correlation id, request logging (route templates only), exception → JSON
│   ├── Options/                       strongly typed settings (validated on start)
│   ├── Responses/                     ApiResponse<T> envelope, PagedResult<T>, PageQuery
│   ├── Security/                      SecureTokens (random + SHA-256), text normalisation/slug/mask
│   └── Validation/                    TimeZoneValidator (shared by Users, Workspaces, TimeTracking)
├── Data/                              TaskFlowDbContext, Configurations/*, Seed/DevelopmentSeeder, health check, design-time factory, Migrations/
├── Infrastructure/
│   ├── Identity/                      ApplicationUser
│   ├── Email/                         IEmailService, SMTP / development sink / disabled, templates, link builder
│   ├── Storage/                       IFileStorageService, LocalFileStorageService, FileValidator
│   └── Services/                      CurrentUserService
└── Features/<Name>/                   one folder per feature, one type per file:
    ├── Controllers/                   HTTP endpoints only
    ├── DTOs/                          request / response / query records
    ├── Entities/                      EF entities and their enums
    ├── Interfaces/                    service contracts (I*Service)
    ├── Services/                      business logic + persistence
    ├── Rules/                         pure, unit-tested domain rules (state machines, ordering, timer math …)
    └── Mapping/                       SQL projection rows (Tasks only)

Features: Auth · Users · Workspaces · Projects · Tasks · Kanban · TimeTracking · Calendar · Gantt · Reports · Dashboard ·
          Search · Clients · ClientPortal · Deliverables · Notifications
```

> Namespace rule: every file in `Features/<Name>/**` uses the single namespace `TaskFlow.Api.Features.<Name>`. Sub-folders
> are organisational only, so a feature needs one `using` regardless of which sub-folder a type lives in. See
> [BACKEND_STRUCTURE.md](BACKEND_STRUCTURE.md).

## Request pipeline (Program.cs)

1. Forwarded headers (optional, behind a proxy)
2. `CorrelationIdMiddleware` reads or creates `X-Correlation-Id`, opens a logging scope, and echoes the header
3. `ExceptionHandlingMiddleware` maps exceptions to the JSON envelope. It never returns stack traces.
4. `RequestLoggingMiddleware` logs method, **route template**, status and duration. It never logs paths with tokens, query strings or bodies.
5. Status code pages give JSON for unknown routes (404) and wrong methods (405)
6. HSTS + HTTPS redirection (outside Development/Testing). Security headers: `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`
7. Routing → CORS (exact origins + credentials) → Authentication (Identity cookie) → Rate limiter → Authorization
8. MVC with a global `CsrfProtectionFilter` (antiforgery header on every unsafe method) and model validation turned into a 400 envelope

## Design decisions

| Topic | Decision |
|---|---|
| Auth | Identity application cookie (HttpOnly, Secure, SameSite configurable). No JWT and no tokens in JS storage. API responses are 401/403 JSON, never redirects. |
| CSRF | ASP.NET Core Antiforgery. The token is read from `GET /auth/csrf-token`, or from the login response after sign-in, and sent as `X-XSRF-TOKEN`. Login and register are protected too (login-CSRF). |
| Tenancy | Every query starts from the authenticated user id. `AccessService` resolves workspace role and project permission from SQL. Clients send ids only, never roles. |
| Roles | Per-workspace roles (Owner/Admin/Member/Viewer) in `WorkspaceMembers`, plus optional per-project access (Manager/Editor/Viewer) in `ProjectMembers`. The pure `PermissionRules` decide; the services only load facts. |
| Ownership | Exactly one owner (`Workspace.OwnerId` plus an Owner membership row). It changes only via transfer-ownership, which is serialized by `RowVersion`. The owner cannot be removed or demoted. |
| Kanban vs status | Columns optionally map to a `TaskItemStatus`. Moving a card into a mapped column sets the status. Changing the status moves the card to the first column mapped to that status. Unmapped columns (e.g. "Backlog") leave the status unchanged. Positions are contiguous 0..n-1 per column and renumbered transactionally. |
| Soft delete | Tasks are soft-deleted (`DeletedAt`, global query filter). Comments are soft-deleted. Workspaces, projects and deliverables are archived, never deleted. |
| Concurrency | `RowVersion` on Workspace, Project, TaskItem, TimerState and Deliverable. Clients may send `rowVersion` to get 409 on stale writes. |
| Timer | `TimerStates` has primary key = UserId, so the database guarantees a single active timer even under concurrent starts. Paused time is excluded. The stop operation is atomic (entry insert + timer delete + RowVersion check). |
| Client access | Separate from membership: `ClientUsers` (identity → client) plus `ClientProjectAccess` (client → project, with composite FKs that enforce the same workspace). It is checked on every request, so a revoke is immediate. Clients only ever see published versions. |
| Activity | One append-only `ActivityLogs` table. Rows with `TaskId` form the task activity history (the spec's TaskActivity). Private-project activity is filtered per viewer. |
| Files | Random storage keys, a private root outside wwwroot, extension allow-list plus magic-byte sniffing, size limits, and authorized streaming endpoints only. |
| Dates | `DateTime` is stored UTC and always read back with `Kind=Utc`. Task and project dates are `DateOnly` (date semantics). Time zones are converted only at the UI boundary or in timesheet bucketing. |
| Aggregation | Reports and dashboards use SQL `COUNT`/`SUM`/`GROUP BY` over permission-filtered `IQueryable`s, with `EXISTS` instead of joins so assignees never multiply counts. |
| Email | `IEmailService` with SMTP, DevelopmentSink (never sends; masked log + local file) or Disabled. |

## Data flow example: moving a Kanban card

`PATCH /api/v1/tasks/{id}/position {columnId, position, rowVersion}` → `TasksController.Move` →
`TaskService.MoveAsync` → `AccessService.RequireTaskAsync(Edit, writable)` (project permission from SQL) →
`KanbanService.MoveTrackedTaskAsync` (loads both columns, `KanbanOrdering.Move`, renumbers, applies mapped status) →
`ActivityLogger` → a single `SaveChanges` (one transaction) → `TaskDetailDto`.
