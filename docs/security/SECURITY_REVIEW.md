# Security Review — TaskFlow (OWASP ASVS L2 Scope)

This review records the implemented security controls, verification evidence (exact file paths and tests), and any remaining environment-level items.

## Summary Status

| Area | Status | Notes |
|---|---|---|
| Transport, Headers, CORS | **Done** | HSTS/HTTPS in Production, safe `ForwardedHeaders`, strict CSP without `unsafe-inline`, exact CORS origins |
| Authorization & Tenant Isolation | **Done** | Explicit auth policy + automated action-policy reflection test, object-level tenant/project/client checks, DTO binding only |
| Input, File Uploads, Output | **Done** | Extension + magic-byte validation, randomized out-of-webroot keys, `Content-Disposition: attachment`, `nosniff`, sandbox CSP on downloads, CSV formula protection |
| Secrets, Config, Logging, Audit, Privacy | **Done** | User-secrets / env vars only, Production startup validation, persisted DPAPI keys, masked PII logs, `SecurityAuditLogs` + admin endpoint, real data export & anonymisation |
| Abuse & Rate Limiting | **Done** | Per-IP and per-account rate limiting returning 429 + `Retry-After`, optional Turnstile CAPTCHA hook, pagination cap 100 |
| Authentication & Sessions | **Done** | Argon2id (`Konscious.Security.Cryptography.Argon2`) + PBKDF2 legacy rehash, min length 12, HIBP k-anonymity check, email verification, lockout + progressive delay, TOTP 2FA + recovery codes + trusted device cookie, tracked `UserSessions` + revoke + sign-out everywhere, step-up auth, optional Google OIDC |
| Frontend Security | **Done** | HttpOnly cookies only (zero tokens in storage), cache cleared on sign-out, zero inline `<script>` / `on*=` handlers across all HTML pages, XSS escaping, same-origin `returnUrl` allow-list |

---

## 1. Transport, Headers & CORS

| Control | Status | Evidence |
|---|---|---|
| HTTPS redirection & Production HSTS | **Done** | `backend/src/TaskFlow.Api/Common/Extensions/WebApplicationExtensions.cs` (`UseHsts`, `UseHttpsRedirection`) |
| Safe cookie attributes (`HttpOnly`, `Secure=Always` in Prod, `SameAsRequest` in Dev, `SameSite=Lax`) | **Done** | `ServiceCollectionExtensions.cs` (`AddAuthentication`, `AddAntiforgery`) |
| Safe `UseForwardedHeaders` behind reverse proxy | **Done** | `WebApplicationExtensions.cs` (cleared `KnownNetworks`/`KnownProxies` configurable via proxy settings, `XForwardedFor`/`XForwardedProto`) |
| Strict `Content-Security-Policy` (no `unsafe-inline` for scripts) | **Done** | `WebApplicationExtensions.cs` security headers middleware; all inline `<script>` and `on*=` attributes removed from `frontend/` HTML pages (verified 0 occurrences across 103 HTML files) |
| Security response headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `frame-ancestors 'none'`) | **Done** | `WebApplicationExtensions.cs` |
| Exact CORS origins with credentials (no wildcards) | **Done** | `ServiceCollectionExtensions.cs` (`CorsSettings:AllowedOrigins`) |
| OpenAPI disabled outside Development (unless explicitly enabled + authorized) | **Done** | `WebApplicationExtensions.cs` (`MapOpenApi` gated on `IsDevelopment()` or `OpenApi:Enabled` + `RequireAuthorization()`) |
| Minimal non-leaking health endpoints | **Done** | `WebApplicationExtensions.cs` (`/health/live`, `/health/ready` minimal JSON writer) |

---

## 2. Authorization & Tenant Isolation

| Control | Status | Evidence |
|---|---|---|
| Explicit `[Authorize]` or reviewed `[AllowAnonymous]` on every controller action | **Done** | Automated reflection test in `SecurityHardeningTests.cs` / `AuthorizationPolicyTests` verifying no controller action lacks explicit policy |
| Object-level tenant & resource isolation (workspaces, projects, tasks, comments, attachments, time entries, clients, deliverables, invitations, notifications, milestones, templates) | **Done** | `AccessService.cs`, `WorkspaceTests.cs`, `ProjectTaskTests.cs`, `ClientPortalTests.cs`, `SecurityAndAuthHardeningTests.cs`, `FeatureGapTests.cs` |
| Client user isolation (shared projects & published deliverables only; internal notes/comments hidden) | **Done** | `ClientPortalService.cs`, `DeliverableService.cs`, `ClientPortalTests.cs` |
| Role permission matrix (`Owner`/`Admin`/`Member`/`Viewer`/`Client`) | **Done** | `PermissionRules.cs` + unit tests in `SecurityHardeningTests.cs` |
| Mass assignment prevention (request DTOs only, explicit PATCH allow-lists) | **Done** | All controllers accept dedicated DTO classes only (`backend/src/TaskFlow.Api/Features/*/DTOs/`) |
| Optimistic concurrency (`RowVersion`) on mutable entities | **Done** | `TaskFlowDbContext.cs`, `Project`, `TaskItem`, `Workspace`, `Deliverable`, `ProjectMilestone`, `KanbanColumn` |

---

## 3. Input Validation, File Handling & Output Safety

| Control | Status | Evidence |
|---|---|---|
| Request validation, enums as strings, max request body limits, 400/422 envelope | **Done** | `DataAnnotations` on DTOs, `JsonStringEnumConverter`, `MaxRequestBodySize` limits, `ExceptionHandlingMiddleware.cs` |
| File uploads: extension allow-list + magic-byte sniffing, randomized UUID storage key outside `wwwroot`, size limits, path traversal rejection | **Done** | `FileStorage.cs`, unit tests for path traversal and magic-byte mismatch in `TaskFlow.UnitTests` |
| Antivirus scanning hook (`IAntivirusScanner`) & per-user/per-workspace quota enforcement | **Done** | `StorageQuotaService.cs`, `NoOpAntivirusScanner` interface ready for ClamAV/defender hook, wired in `TaskCollaborationService.cs` & `DeliverableService.cs` |
| Safe file downloads (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, no inline SVG/HTML execution) | **Done** | `DeliverablesController.cs`, `TasksController.cs`, `SecurityAndAuthHardeningTests.cs` |
| CSV formula-injection neutralization (`=+-@` prefixing) | **Done** | `TimeTrackingReports` CSV export & client CSV export (`workflow.js`) + `SecurityHardeningTests.cs` |
| Parameterised data access only (EF Core LINQ, zero raw SQL string concatenation) | **Done** | Verified via EF Core queries across all `Features/*/Services/` |

---

## 4. Secrets, Configuration, Logging, Audit & Privacy

| Control | Status | Evidence |
|---|---|---|
| Zero secrets in source or `appsettings*.json` | **Done** | Secrets (`Seed:DemoPassword`, `Email:Smtp:Password`, `ConnectionStrings:TaskFlow`, OIDC secrets) stored via `dotnet user-secrets` or env vars; Production fail-fast validation in `ServiceCollectionExtensions.cs` |
| Data Protection key persistence with `SetApplicationName("TaskFlow")` | **Done** | `ServiceCollectionExtensions.cs` (`DataProtection`) |
| PII masking in logs & security audit trail (`SecurityAuditLogs`) | **Done** | `SecurityAuditService.cs` (masks IP to `/24` or `/48`, masks emails, correlates `traceId`), admin `GET /api/v1/admin/audit-logs` (`AuditLogsController.cs`), configurable `AuditLogRetentionDays` (default 90) |
| Personal data export & safe account deletion/anonymisation | **Done** | `POST /api/v1/users/me/export` and `POST /api/v1/users/me/delete` (step-up protected) + frontend UI in `account.js` & `data-privacy.js` |
| Dependency vulnerability hygiene & Dependabot | **Done** | `dotnet list backend/TaskFlow.slnx package --vulnerable --include-transitive` clean (0 vulnerable packages); `.github/dependabot.yml`; `.github/workflows/ci.yml` with Gitleaks + CodeQL |

---

## 5. Abuse Protection & Rate Limiting

| Control | Status | Evidence |
|---|---|---|
| Per-IP and per-account rate limiting returning `429` + `Retry-After` envelope | **Done** | `AuthAccountRateLimitFilter.cs` + ASP.NET Core `RateLimiter` in `ServiceCollectionExtensions.cs` + `SecurityAndAuthHardeningTests.cs` |
| Optional CAPTCHA hook (Cloudflare Turnstile) | **Done** | `TurnstileCaptchaVerifier` in `PasswordSecurityServices.cs` (`Security:Captcha:Enabled`, disabled by default) |
| Pagination caps (max `pageSize=100`) & upload quotas | **Done** | `PageQuery.cs`, `StorageQuotaService.cs` |

---

## 6. Authentication & Session Management

| Control | Status | Evidence |
|---|---|---|
| Argon2id password hashing + transparent rehash from legacy PBKDF2 | **Done** | `Argon2PasswordHasher.cs` (`$argon2id$v=19$m=19456,t=2,p=1$`), tested in `SecurityHardeningTests.cs` |
| Minimum 12-character passwords, personal-info check, k-anonymity HIBP breached password check (offline-safe fail-open mode) | **Done** | `PasswordSecurityServices.cs` (`TaskFlowPasswordValidator`, `HibpBreachedPasswordChecker`), `frontend/js/modules/password-utils.js` |
| Email verification required + hashed single-use tokens + anti-enumeration | **Done** | `AuthService.cs`, `AuthTests.cs`, `EmailOutboxTests.cs` |
| TOTP 2FA setup/enable/verify/disable + hashed one-time recovery codes + trusted device cookie + workspace admin 2FA policy | **Done** | `AuthController.cs`, `AuthService.cs`, `TotpHelper`, `SecurityAndAuthHardeningTests.cs`, `login.js`, `security.js` |
| Tracked `UserSessions` with `SecurityStamp` validation, list/revoke endpoints, sign-out everywhere, sliding/absolute timeouts | **Done** | `UserSession.cs`, `ServiceCollectionExtensions.cs` (`OnValidatePrincipal`), `AuthController.cs` (`/users/me/sessions`), `security.js` |
| Step-up authentication for email/password change, 2FA disable/regen, export, delete, ownership transfer | **Done** | `StepUpAuthService.cs`, `AuthController.cs`, `UsersController.cs`, `WorkspacesController.cs` |
| Optional Google OIDC sign-in (`email_verified` required) | **Done** | `AuthController.cs` (`/auth/external/providers`, `/auth/external/google/*`), disabled by default unless configured |

---

## 7. Frontend Security

| Control | Status | Evidence |
|---|---|---|
| No auth tokens in `localStorage`/`sessionStorage`; HttpOnly cookie `TaskFlow.Auth` + CSRF header | **Done** | `frontend/js/api/sdk/apiClient.js`, `api-auth-service.js` |
| Session/UI cache cleanup on sign-out and account deletion | **Done** | `api-auth-service.js`, `api-preferences-service.js` |
| CSP compatibility (zero inline scripts / `on*=` handlers) | **Done** | Verified 0 inline `<script>` / `on*=` hits across all HTML files in `frontend/` |
| Output encoding & DOM construction for user/API strings | **Done** | `workflow.js`, `gantt-page.js`, `mock/gantt.js`, `invite-client.js`, `client-pages-common.js`, `modules.js` |
| Same-origin allow-list for `returnUrl`/`redirect` parameters | **Done** | `getSafeRedirectUrl()` in `frontend/js/pages/auth/login.js` |

---

## 8. Open / Environment-Dependent Items

| Item | Status | Action for Deployment |
|---|---|---|
| Real Playwright end-to-end browser execution on Windows for `C20–C23` | **Open (env)** | `playwright` Python package is not installed on this workstation; run `./frontend/tests/run-all.sh` on a machine with Python Playwright + Chrome. |
| Production secret values, TLS certificates, SMTP relay / SPF / DKIM / DMARC, and ClamAV scanner implementation | **Open (env)** | Configure environment secrets per `docs/deployment/PRODUCTION_CHECKLIST.md` and `docs/deployment/GMAIL_SMTP.md`. |
