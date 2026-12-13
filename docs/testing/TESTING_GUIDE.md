# Testing

## Suites

| Suite | Framework | Scope | Count |
|---|---|---|---|
| `backend/tests/TaskFlow.UnitTests` | xUnit 2.9 | Pure rules: role matrix and project permission (`PermissionRules`), Kanban ordering/normalization, progress, task status side effects, timer arithmetic (pause/resume, skew, UTC), deliverable and change-request state machines, dependency cycle detection, secure tokens, slugs and masking, file signature sniffing, file-name sanitization, storage path traversal, DataAnnotations/IValidatableObject DTO validation (incl. profile phone), CSV escaping, chart zero-filling | 54 test methods / **135 cases** |
| `backend/tests/TaskFlow.IntegrationTests` | xUnit + `WebApplicationFactory<Program>` | The real pipeline: Identity cookies, CSRF filter, rate limiter, model validation, exception mapping, EF Core, files, e-mail outbox. Covers all **159** routes. | 61 test methods |

### Integration scenarios (by class)

- **AuthTests**: register → read the confirmation link from the dev outbox → verify → login → `/auth/me` → logout; 401 JSON (no redirect); unconfirmed e-mail (403 only with the right password); identical errors for unknown e-mail vs wrong password; duplicate registration indistinguishable with no second account; missing or forged CSRF → 400; login requires CSRF; camelCase validation keys; password policy; forgot/reset single-use token; change password; profile, preferences, avatar authorization; JSON 404; health endpoints.
- **WorkspaceTests**: atomic owner membership; Owner/Admin/Member/Viewer matrix; outsiders get 404; last-owner rules and ownership transfer; stale `rowVersion` → 409; hashed, single-use, e-mail-bound invitations; **concurrent double accept → one membership**; revoked/expired/rotated tokens; archive read-only + restore preserves children; pagination contract and page-size cap.
- **ProjectTaskTests**: default columns + creator Manager; private projects (404) vs admins; Workspace-visible read-only for non-members; workspace-member eligibility; cross-workspace reads and writes blocked (including search); assignment eligibility + notification + My Tasks; **drag-and-drop order persists after reload and maps status**; atomic board save + `stale_board`; checklist positions unique and contiguous; comment author rights; attachment type spoofing, name sanitization, **unauthorized download (404/401)**; stale task update 409; archived project read-only; soft delete rights; overview metrics from real tasks.
- **TimeAndReportTests**: timer lifecycle survives reload, **repeated stop → 409**, pause/resume conflicts, UTC `Z` timestamps; **6 concurrent starts → exactly one timer**; manual entries (inaccessible project 404, invalid range 400, overlap 409, others cannot edit, team listing Owner/Admin only); timesheet day buckets + member protection; **no over-counting with two assignees**; **report date boundaries**; self vs team scope; dashboard excludes private projects; CSV formula safety; calendar de-duplication + empty range + invalid range; Gantt cycle/self/cross-project/duplicate + conflict reporting.
- **ClientPortalTests**: client users never inherit internal access (projects, tasks, comments, workspace, clients, team time, search); **client A cannot reach client B**; unpublished versions invisible and undownloadable; review state machine, **reviewer identity cannot be forged**, invalid transition 409, non-current version 409; **revoke and client archive effective immediately**, re-grant keeps history; no cross-workspace grants; client invitation expiry and e-mail binding; **notifications user-scoped** and preference opt-out.
- **SecondaryEndpointTests**: every remaining endpoint (e-mail change flow, sign-out-everywhere, icons, onboarding invitations, project member changes, checklist reorder, attachment list/delete rights, task archive/restore/activity, dependencies list/delete, column CRUD with unmapped default column, timer discard, time-entry delete, calendar CRUD and privacy, notification delete, client contacts, invitation reject/revoke, portal user removal, change requests scoping, deliverable archive).

## Databases for integration tests

- **Default (no configuration):** a file-based **SQLite** database per test class, created with `EnsureCreated()` from the same EF model. This is a *relational approximation*. Filtered unique indexes, composite FKs, check constraints, transactions and unique violations all behave relationally. `rowversion` is emulated by the context (a new random token on every update). **SQLite results are not claimed as SQL Server behaviour.**
- **SQL Server (authoritative):** set `TASKFLOW_TEST_SQLSERVER` to a server connection string (any database name; a unique `TaskFlow_IT_<guid>` database is created per test class and dropped afterwards). The factory applies the real migrations when they exist, and otherwise uses `EnsureCreated`.

```bash
docker compose up -d sqlserver
export TASKFLOW_TEST_SQLSERVER="Server=localhost,1433;User Id=sa;Password=$MSSQL_SA_PASSWORD;TrustServerCertificate=True"
dotnet test backend/tests/TaskFlow.IntegrationTests -c Release
```

## Frontend checks (`frontend/tests/`, run all with `frontend/tests/run-all.sh`)

| Check | What it proves | Needs |
|---|---|---|
| `check-imports.mjs` | Every relative `import` and `<script type="module">` in 305 files resolves, and every named import exists in its target (found the missing `isValidISODate`) | Node |
| `check-links.mjs` | Every local `href`/`src` in all 102 pages points to an existing file (`--public-only` for the landing + public pages) | Node |
| `check-sdk-sync.mjs` | `frontend/js/api/sdk` is identical to `backend/frontend-api-sdk/js` | Node |
| `run-adapter-tests.mjs` (27 tests) | The real service layer (facades, API client, mappers) against `fake-api.mjs`, an in-memory API that enforces the C# DTO field names, enum spellings and the CSRF header: register, verify, sign-in (incl. wrong password with no redirect), workspace create, invitations (preview/accept/decline/partial failure), hydration of settings, preferences and notification mapping, profile + avatar (multipart), password and e-mail change, reset, export, 401 → session-expired, sign-out | Node |
| `run-demo-mode-test.mjs` | `useApi:false` still works with the network disabled | Node |
| `browser_check.py` | Real Chrome (Playwright): all 102 pages load in API mode **and** demo mode without script errors or missing local files, the landing page works without a session; sign-in error and redirect, register → verify page, e-mail verified good/bad link, team invitation preview/accept, sample-data banner rules, security dialog field | Python playwright + Chrome (`CHROME_PATH`) |

The fake API is **not** the real server (no cookies, no antiforgery cookie, simplified validation): see KNOWN_GAPS section D.

## Other checks

| Check | Command |
|---|---|
| SDK ↔ controller route contract | `node backend/frontend-api-sdk/contract-tests/check-sdk-contract.mjs` (`--strict` also fails on unwrapped routes) |
| SDK syntax | `for f in backend/frontend-api-sdk/js/*.js; do node --check $f; done` |
| Route coverage by integration tests | `python3 backend/scripts/route_inventory.py \| head -1` |
| OpenAPI export + cross-check | `backend/scripts/export-openapi.sh` (writes `docs/api/openapi.v1.json`, then runs the contract check against it) |
| Everything | `backend/scripts/verify.sh` |

## What the tests do not cover

The frontend running against the real ASP.NET server, the 69 pages that still use sample data, real SMTP delivery, multi-instance deployments, load and performance
testing, and browser-level cookie behaviour across real origins. See [KNOWN_GAPS.md](../KNOWN_GAPS.md).
