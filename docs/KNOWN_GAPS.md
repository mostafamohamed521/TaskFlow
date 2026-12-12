# Known gaps and unverified items

An honest ledger, ordered by priority.

## A. Closed Gaps (Previously Open, Now Implemented & Verified)

| # | Item | Resolution |
|---|---|---|
| 1 | **EF Core migrations** | Added `InitialCreate` and `SecurityAndFeatureGaps` in `backend/src/TaskFlow.Api/Data/Migrations/` and regenerated `docs/database/sql/TaskFlow_AllMigrations.sql`. |
| 2 | **NuGet vulnerability audit & build/test baseline** | Upgraded Microsoft packages to `10.0.16`, added MailKit `4.18.2`, Otp.NET `1.4.1`, Argon2 `1.3.1`, OpenIdConnect `10.0.16`. `dotnet list package --vulnerable --include-transitive` reports 0 vulnerable packages. `TaskFlow.UnitTests` and `TaskFlow.IntegrationTests` (SQLite) compile cleanly (0 warnings) and pass. |
| 3 | **Clients, Client Portal, Team, Milestones, Templates, Onboarding** | Wired all 16 staff client pages + 11 portal pages (`clients-live.js` + `workflow.js`), `team/index.html` (`modules.js`), `scheduling/milestones.html`, `tasks/templates.html`, `onboarding/complete-profile.html`, `onboarding/preferences.html`, `workspace-switcher.js`, `notifications.js`, and `search.js`. Added milestones, labels, task templates, threaded comments, comment attachments, move-project, Kanban column colours/WIP enforcement, timer project switching, dashboard previous-period comparison, CR title/priority, deliverable comments, portal milestones/activity, and invitation expiry choice. |
| 4 | **Security hardening & Modern Auth** | Added Argon2id hashing (with legacy PBKDF2 rehash on login), min length 12, HIBP k-anonymity check, TOTP 2FA + recovery codes + trusted device cookie, tracked `UserSessions` list/revoke + `SignOutEverywhere`, step-up authentication, optional Google OIDC, `SecurityAuditLogs` + admin endpoint, personal data export (`POST /users/me/export`) & safe account anonymisation (`POST /users/me/delete`), `IAntivirusScanner` hook, storage quotas, strict CSP (0 inline scripts/handlers across HTML), and per-IP/per-account rate limiting. |
| 5 | **Gmail SMTP & Outbox** | Replaced `System.Net.Mail.SmtpClient` with `MailKitSmtpTransport` + persistent `EmailOutboxMessages` queue (`EmailOutboxProcessor`, retry + DeadLetter), localized HTML/text templates, `/api/v1/admin/email/check|test`, `--check-smtp`, and `docs/deployment/GMAIL_SMTP.md`. Tested via in-process `SmtpServer` unit tests and integration tests. |

---

## B. Remaining Verification / Environment Gaps

| # | Gap | Impact | How to close |
|---|---|---|---|
| 1 | **Playwright/Chrome browser run on Windows host** | `py` on this machine does not have `playwright` installed, so `frontend/tests/browser_check.py` (including blocks C20–C23) did not run against a live Chromium browser here. | Run `bash frontend/tests/run-all.sh` on a machine with Python `playwright` + Chrome installed. (All Node checks — JS syntax, import resolution, local links, SDK sync, SDK contract, 28 adapter tests including `clients-live`, and demo mode — ran and passed.) |
| 2 | **SQL Server integration-test leg (`TASKFLOW_TEST_SQLSERVER`)** | Integration tests ran against the SQLite test database fallback (`72/72` passed earlier; re-running final pass now). Real SQL Server `rowversion` and T-SQL constraint verification require SQL Server. | Run with `TASKFLOW_TEST_SQLSERVER="<conn>" dotnet test backend/TaskFlow.slnx` or `docker compose up -d sqlserver`. |
| 3 | **Live Gmail SMTP delivery with real Google App Password** | In-process `SmtpServer` verified MailKit TLS/AUTH/send mechanics; actual delivery to Gmail requires owner's App Password in user-secrets. | Follow `docs/deployment/GMAIL_SMTP.md` to configure `Email:Smtp:*` in user-secrets and test `POST /api/v1/admin/email/test`. |
| 4 | **Real ASP.NET server + browser E2E walkthrough** | `backend` integration tests exercised real controllers/EF Core; `frontend` adapter tests exercised `fake-api.mjs`. Running both together in a browser requires LocalDB/SQL Server. | Run `./backend/scripts/start-localdb.ps1` and test the live flows on `http://localhost:5500`. |
| 5 | **OpenAPI JSON export (`docs/api/openapi.v1.json`)** | Served at runtime in Development (`/openapi/v1.json`); static snapshot file not checked in. | Start API and run `backend/scripts/export-openapi.sh`. |

## C. Intentional Architecture Choices

| # | Item | Notes |
|---|---|---|
| 6 | **Upload malware scanning (`IAntivirusScanner`)** | Defaults to `NoOpAntivirusScanner` (magic-byte sniffing, extension allow-list, size limits, and storage quotas are active). Wire ClamAV/Defender behind `IAntivirusScanner` for high-risk multi-tenant hosting. |
| 7 | **File storage & rate limiting** | Local private disk (`IFileStorageService`) and in-memory rate limiting by default. Move to shared blob storage / Redis limiter when scaling horizontally. |
| 8 | **Notifications transport & browser convenience toggles** | Polled unread count (`pollUnread`) instead of WebSockets/SignalR. Client-side UI convenience toggles in `settings/data-privacy` (`profileVisibility`, `usageAnalytics`, `productFeedback`, `emailVisibility`) and local density/date-format preferences stay in browser storage alongside server `PUT /users/me/preferences` and `POST /users/me/export` & `POST /users/me/delete`. |
| 9 | **Third-party Google Fonts** | Pages include Google Fonts stylesheets; when offline they fall back cleanly to system UI fonts (`Inter`, `sans-serif`). |

### Notification e-mails (added)
`NotificationDispatcher` now also e-mails every in-app notification (platform-styled `EmailTemplates.Notification`, queued through the outbox, idempotency key, Arabic or English from the user's language preference) to recipients with a confirmed address who did not opt out of that type. Invitations keep their own dedicated e-mail. Per-type opt-outs already exist; there is **no separate "e-mail off but in-app on" switch yet**. Verified only by compilation; not executed against SQL Server or a real SMTP server.

## UI polish pass (2026-12-12)
- Right-hand columns on task pages enlarged (`css/pages/tasks/task-comfort.css`).
- Drop-downs, date and time fields share one style (`css/components/form-polish.css`, linked on all app pages).
- Settings (profile, preferences, notifications) verified against the fake API: save -> reload keeps the saved values. Not verified against the real SQL Server API.
- Preference fields with no server column (date format, time format, density...) are still stored per browser, not on the server.
