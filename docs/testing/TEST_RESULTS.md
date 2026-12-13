# Test results — Current Verified Baseline

All backend unit tests, integration tests, NuGet vulnerability audits, SDK contract checks, and Node frontend checks were executed on this machine after the final edits.

| Check | Result |
|---|---|
| `dotnet build backend/TaskFlow.slnx --no-restore` | **PASSED** (`0 Warning(s)`, `0 Error(s)`) |
| `dotnet list backend/TaskFlow.slnx package --vulnerable --include-transitive` | **PASSED** (`0` vulnerable packages across `TaskFlow.Api`, `TaskFlow.UnitTests`, `TaskFlow.IntegrationTests`) |
| `dotnet test backend/TaskFlow.slnx --no-build` (`TaskFlow.UnitTests`) | **144 passed, 0 failed, 0 skipped** (Total 144) |
| `dotnet test backend/TaskFlow.slnx --no-build` (`TaskFlow.IntegrationTests`, SQLite test DB) | **72 passed, 0 failed, 0 skipped** (Total 72) |
| `node backend/frontend-api-sdk/contract-tests/check-sdk-contract.mjs` | **PASSED** (196 server routes, 196 SDK calls; 7 binary/redirect routes intentionally outside JSON SDK wrapper) |
| CSP static check (inline `<script>` / `on*=` attributes across all 103 HTML files) | **PASSED** (0 occurrences) |
| `node frontend/tests/check-imports.mjs` | **PASSED** (659 import/script references checked in 332 files; all imports resolve) |
| `node frontend/tests/check-links.mjs` | **PASSED** (3,753 local links checked in 103 pages; no broken local links) |
| `node frontend/tests/check-sdk-sync.mjs` | **PASSED** (`SDK copy in sync (16 files)`) |
| `node frontend/tests/run-adapter-tests.mjs` | **28 passed, 0 failed** (including `clients-live`, `POST /users/me/export`, `POST /users/me/delete`) |
| `node frontend/tests/run-demo-mode-test.mjs` | **PASSED** (`demo mode ok (no network used)`) |
| `node --check` on all `frontend/js/**/*.js` | **PASSED** (checked cleanly across all JS modules) |
| `frontend/tests/browser_check.py` (Playwright/Chrome E2E incl. `C20–C23`) | **NOT RUN (environment)**: `py` on this machine has no `playwright` package installed (`ModuleNotFoundError: No module named 'playwright'`) |
| SQL Server integration leg (`TASKFLOW_TEST_SQLSERVER`) & live Gmail delivery | **NOT RUN (environment)**: integration tests ran against SQLite fallback; Gmail SMTP sending was verified against in-process `SmtpServer` (`EmailAndSmtpTests`, `EmailOutboxTests`), not external `smtp.gmail.com` with live credentials |

---

## Key Suite Coverage Added & Verified

- **MailKit SMTP & Outbox (`EmailAndSmtpTests`, `EmailOutboxTests`)**: MailKit transport delivery against in-process `SmtpServer`, template rendering & HTML encoding, persistent `EmailOutboxMessages` retry/dead-letter handling, registration enqueuing confirmation email, `/api/v1/admin/email/check` & `/api/v1/admin/email/test`.
- **Auth & Security Hardening (`SecurityHardeningTests`, `SecurityAndAuthHardeningTests`)**: Argon2id hashing + PBKDF2 legacy rehash on login, 12-char minimum password policy & personal-info check & offline-safe HIBP k-anonymity check, TOTP 2FA setup/enable/verify/disable + recovery codes + trusted device + workspace admin 2FA requirement, tracked `UserSessions` list/revoke + `SignOutEverywhere`, step-up authentication, per-IP & per-account 429 rate limits, upload validation + quotas + `nosniff`/sandbox headers on downloads, CSV formula injection neutralization, controller `[Authorize]`/`[AllowAnonymous]` reflection check, security audit log filtering, data export, and account anonymisation.
- **Feature Gaps (`FeatureGapTests`)**: Milestones (staff & client-portal), project labels, task templates CRUD + `from-template`, task move-project, threaded comments + comment attachments, Kanban column colors & WIP limit enforcement, running timer project switch, dashboard previous-period comparison, change request title/priority, plain deliverable comments (`isInternal` isolation), portal activity feed, and client invitation `expiryDays`.

## Verification of the merged project (latest)

- Offline harness (`backend/tools/offline-verification/run.sh`, NuGet unavailable): API, unit-test and integration-test projects **compile with 0 errors** (stubs added for MailKit/MimeKit, Konscious Argon2, Otp.NET, OpenIdConnect, `ContainsAsync`, `WithWebHostBuilder`). 138 of 140 unit cases pass; the 2 that fail call the stubbed Argon2 / TOTP libraries (they need the real NuGet packages). `EmailAndSmtpTests.cs` needs the SmtpServer package and is excluded from the offline harness only.
- SDK <-> controllers contract check: PASSED.
- Frontend `run-all.sh`: syntax, imports (659 refs), links (3,753), SDK sync, adapter tests, demo mode, Chrome loads 102 pages in both modes, 285 live assertions: **all passed**, including the shared sidebar/top-bar check on 64 app pages.
- Fixed in this pass: Security page never showed the live sessions list (`formatDateTime` was given an ISO string -> RangeError, swallowed). Three stale test expectations updated (templates are wired now; sessions; a test used a non-existent `about.html`). Page-status count table corrected (90 Wired, 12 Static).
- NOT verified here: real `dotnet build/test`, EF migrations, SQL Server, Gmail SMTP, the real API with the real frontend (needs your machine).

## Sign-in persistence, logo and notification e-mail (latest)
- Frontend `run-all.sh`: **290 live assertions passed, 0 failed** (new: landing keeps a signed-in user signed in and offers "Go to Overview"; login page redirects a signed-in user home; sidebar logo links to Overview).
- Backend: notification e-mail mirroring compiles (0 errors); 138/140 offline unit cases pass (the 2 need the real Argon2 / OTP packages). The mirroring itself was **not executed** (no SQL Server / SMTP here).
