# Production Deployment Checklist — TaskFlow

Use this checklist before exposing TaskFlow to real users.

## 1. Secrets & Configuration (Never in Source Control)
- [ ] Set `ConnectionStrings__TaskFlow` to a TLS-enabled SQL Server connection string (`Encrypt=True;TrustServerCertificate=False` in production).
- [ ] Set `Email__Mode=Smtp` (or swap `IEmailTransport` for Brevo/SendGrid/SES/Resend for >500 recipients/day) and configure `Email__FromAddress`, `Email__Smtp__Host`, `Email__Smtp__Port`, `Email__Smtp__Username`, `Email__Smtp__Password` via environment variables / Azure Key Vault / secret manager.
- [ ] Set `App__FrontendBaseUrl` and `CorsSettings__AllowedOrigins__0` to your exact HTTPS origin(s) — no wildcards (`*`), no `http://` in production.
- [ ] Ensure `Seed__Enabled=false` in production (never seed demo accounts in production).
- [ ] If enabling Google Sign-In (`Authentication__Google__Enabled=true`), supply `ClientId` and `ClientSecret` via secret store only.
- [ ] If enabling Turnstile CAPTCHA (`Security__Captcha__Enabled=true`), set `SiteKey` and `SecretKey`.

## 2. Transport, Proxy & Cookies
- [ ] Terminate TLS at your reverse proxy / load balancer and enable HTTPS redirection + HSTS (`WebApplicationExtensions.cs`).
- [ ] Configure `ForwardedHeaders` (`KnownProxies` / `KnownNetworks`) to trust only your proxy IPs so IP rate limiting and session IP logging use the real client IP safely.
- [ ] Confirm `ASPNETCORE_ENVIRONMENT=Production` so cookies enforce `Secure=Always`, OpenAPI stays disabled, and stack traces never leak.
- [ ] Persist ASP.NET Data Protection keys on durable shared storage (`DataProtection:KeyDirectory`) across instances with `SetApplicationName("TaskFlow")`.

## 3. Database & Backups
- [ ] Apply EF migrations idempotently (`docs/database/sql/TaskFlow_AllMigrations.sql` or `dotnet ef database update`) instead of `EnsureCreated`.
- [ ] Enable automated encrypted SQL Server backups + point-in-time recovery and test a restore drill.
- [ ] Configure `Security__AuditLogRetentionDays` (default 90) and archive/purge old rows per legal policy.

## 4. Abuse Protection, Uploads & Antivirus
- [ ] Store uploaded files (`Storage:RootPath`) outside web roots on private durable storage with encrypted volumes.
- [ ] Implement a real virus scanner behind `IAntivirusScanner` (e.g., ClamAV sidecar) in `Infrastructure/Storage/` and verify upload rejection behavior.
- [ ] Review rate limits (`RateLimiting:*` and `Security:AuthAccountRequestsPerMinute`) for your expected concurrency.

## 5. E-mail Deliverability (SPF / DKIM / DMARC)
- [ ] For custom domains with a transactional SMTP provider, publish valid SPF, DKIM, and DMARC DNS records.
- [ ] Verify `GET /api/v1/admin/email/check` returns healthy SMTP connectivity and test via `POST /api/v1/admin/email/test`.

## 6. Monitoring & Operations
- [ ] Wire `/health/live` (liveness) and `/health/ready` (DB + outbox + SMTP) to container/uptime probes.
- [ ] Ship structured logs (`traceId`, `X-Correlation-Id`, `SecurityAuditLogs`) to centralized monitoring and alert on repeated lockouts, `EmailOutbox` DeadLetter rows, and 5xx spikes.
- [ ] Review Dependabot PRs and GitHub Actions (`CI`, `Gitleaks`, `CodeQL`) regularly.
