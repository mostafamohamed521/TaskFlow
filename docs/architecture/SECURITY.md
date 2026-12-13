# Security

| Area | Implementation | Where |
|---|---|---|
| Passwords | ASP.NET Core Identity hashing (PBKDF2). Policy: ≥8 chars, upper + lower + digit, ≥4 unique characters. Never logged. | `AddTaskFlowSecurity` |
| Lockout | 5 failed attempts → 15 minutes (configurable). Enabled for new users. | Identity options |
| E-mail confirmation | Required before sign-in (`Security:RequireConfirmedEmail`). The unconfirmed state is revealed **only** to someone who knows the password. | `AuthService.LoginAsync` |
| Anti-enumeration | Register, resend, forgot-password and e-mail change give identical responses whether or not the account exists. Login uses one message for an unknown e-mail and a wrong password. A duplicate register sends the real owner a confirmation or reset mail instead. | `AuthService`, `UserService` |
| Session cookie | `TaskFlow.Auth`: HttpOnly; `Secure` = Always (prod); SameSite configurable (Lax default; `None` forces Secure). 8 h sliding, or `RememberMeDays` when persistent. Security stamp revalidated every 5 min; "sign out everywhere" rotates the stamp. | `ConfigureApplicationCookie` |
| API auth responses | 401/403 JSON envelopes. Login/access-denied redirects are disabled. | cookie events |
| CSRF | Antiforgery token in `X-XSRF-TOKEN` required on **all** unsafe methods, including login and register (login CSRF). The token is bound to the identity; login returns a fresh one. Its cookie is HttpOnly and `SameSite=Strict` (or `None` in cross-site mode). | `CsrfProtectionFilter`, `AuthController.CsrfToken` |
| CORS | Exact origin allow-list with credentials. Wildcards throw at startup. Limited methods and headers. Exposes `X-Correlation-Id`, `Location`, `Content-Disposition`. | `AddCors` |
| Rate limiting | `auth-sensitive` policy: 10/min per IP (register, login, verify, resend, forgot, reset, change password, e-mail change, invitation endpoints). Global: 600/min per user or IP. Returns 429 JSON with `Retry-After`. | `AddRateLimiter` |
| One-time tokens | Workspace and client invitations: 32 random bytes (base64url). **Only the SHA-256 is stored.** Configurable expiry (7 days); single use via a conditional `UPDATE … WHERE Status = Pending`; a resend rotates the hash (the old link dies); revocable; bound to the invitee's confirmed e-mail. Identity reset, confirm and change-email tokens are Data Protection tokens (24 h) that become invalid when the security stamp changes. | `SecureTokens`, `InvitationService`, `ClientService` |
| Tenant isolation | Every lookup resolves membership from SQL using the cookie user id. A foreign tenant returns 404. Client grants use composite FKs, so the database rejects cross-workspace grants. | `AccessService`, ERD |
| Mass assignment | Request DTOs only. Ids, roles and owners from bodies are ignored for authorization. The reviewer identity always comes from the cookie (a test proves a body `reviewerUserId` is ignored). | DTOs |
| Concurrency | RowVersion → 409. A unique timer-per-user key, unique memberships, filtered unique pending invitations and active grants, unique review per version and reviewer, unique version numbers. | configurations |
| File uploads | Size limits (5 MB images, 20 MB files, 25 MB request). Extension allow-list plus **magic-byte sniffing** (text types reject NUL bytes). The server decides the Content-Type. The original name is sanitized (path parts and control characters stripped). Random storage key `category/yyyy/MM/<guid>.<ext>`. Root outside wwwroot. Traversal-safe path resolution. Downloads only through authorized endpoints with `Cache-Control: private, no-store`. No executable or HTML types. | `FileValidator`, `LocalFileStorageService` |
| Client data minimization | Portal DTOs carry no task, time, member or progress data. Clients see published versions only, and only their own client's reviews and change requests. | `ClientPortalService`, `DeliverableService` |
| Notifications | User-scoped (another user's id → 404). Sent only to recipients who can open the referenced resource. Bodies contain names and titles the recipient can already see. | `NotificationDispatcher` |
| Errors and logging | Central exception middleware: no stack traces or exception messages leak for 500s. Each response has a correlation id. Request logs record the **route template**, never raw paths (tokens live in paths), query strings or bodies. E-mails are logged masked (`j***@example.com`). JSON console logs in production. | `Middlewares.cs` |
| CSV export | RFC 4180 quoting plus a spreadsheet formula-injection guard (`=`, `+`, `-`, `@` prefixed with `'`). | `ReportService.Csv` |
| Headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`; HSTS + HTTPS redirect outside Development. | `Program.cs` |
| Secrets | None in git. Use user-secrets locally and environment variables in production. `appsettings.Development.json`, `.env`, `App_Data/` and keys are git-ignored. Demo passwords come only from `Seed:DemoPassword`. | `.gitignore`, `example.env` |
| Data Protection | Keys can be persisted (`Security:DataProtectionKeysPath`), which multi-instance deployments require so cookies and tokens survive restarts. | `AddDataProtection` |

## Threats considered but not fully mitigated

See [KNOWN_GAPS.md](../KNOWN_GAPS.md): no malware scanning of uploads, no MFA, no CAPTCHA, no audit export, local-disk file
storage only, and no server-side session list.
