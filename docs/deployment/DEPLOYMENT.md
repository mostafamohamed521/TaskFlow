# Deployment

> Not labelled production-ready. This is a graduation-project backend that has not been load-tested and that has the
> open items listed in [KNOWN_GAPS.md](../KNOWN_GAPS.md). The guidance below is the intended path.

## 1. Build artefacts

```bash
./backend/scripts/add-initial-migration.sh            # once, then commit Data/Migrations/*
dotnet publish backend/src/TaskFlow.Api -c Release -o out/api
dotnet ef migrations script --idempotent --project backend/src/TaskFlow.Api -o out/taskflow.sql   # for a DBA-run upgrade
```

## 2. Database

- SQL Server 2019+ / Azure SQL. Create a login with `db_datareader`, `db_datawriter` and (only for migration runs) `db_ddladmin`.
- **Prefer running `out/taskflow.sql` in a maintenance window** over `Database:ApplyMigrationsOnStartup=true` for shared or production databases. Take a backup before every schema change.
- Backups: full daily, log every 15 min (RPO ≈ 15 min). Test restores monthly. Uploaded files (below) must be backed up together with the database.

## 3. Configuration (environment variables)

```bash
ASPNETCORE_ENVIRONMENT=Production
ConnectionStrings__TaskFlow="Server=sql.internal;Database=TaskFlow;User Id=taskflow_app;Password=<secret>;Encrypt=True"
App__FrontendBaseUrl=https://app.example.com
Cors__AllowedOrigins__0=https://app.example.com        # omit when the UI is served from the same origin
Security__CookieSecurePolicy=Always
Security__CookieSameSite=Lax                           # None only when the UI is on a different site (requires HTTPS)
Security__UseForwardedHeaders=true                     # behind nginx / IIS / Azure Front Door
Security__DataProtectionKeysPath=/var/taskflow/keys    # shared, persistent volume (required for >1 instance)
FileStorage__RootPath=/var/taskflow/uploads            # persistent, private, backed up; never under wwwroot
Email__Mode=Smtp
Email__FromAddress=no-reply@example.com
Email__Smtp__Host=smtp.example.com
Email__Smtp__Port=587
Email__Smtp__Username=<secret>
Email__Smtp__Password=<secret>
Database__ApplyMigrationsOnStartup=false
Seed__Enabled=false
OpenApi__Enabled=false
```

Store secrets in the platform secret store (Azure Key Vault, AWS Secrets Manager, Docker/Kubernetes secrets), never in
images or git.

## 4. Reverse proxy

- Terminate TLS at the proxy; forward `X-Forwarded-For` and `X-Forwarded-Proto` (`Security:UseForwardedHeaders=true`). If the proxy is not on loopback, list its IPs in `Security__KnownProxies__0..n`; otherwise forwarded headers are ignored by design.
- Same-origin layout (recommended): `https://app.example.com/` → static HTML/JS, `https://app.example.com/api/` and `/health/` → Kestrel.
- Increase the proxy body limit to at least 25 MB for uploads.

## 5. Health and monitoring

- Liveness: `GET /health/live` (process up). Readiness: `GET /health/ready` (database reachable).
- Logs: JSON console (structured, scopes include `CorrelationId`). Ship them to your log stack. The `traceId` users see in error responses equals `X-Correlation-Id`.
- Alert on 5xx rate, 429 spikes, readiness failures and lockout bursts.

## 6. Scaling notes

- Stateless API apart from **Data Protection keys** (shared path or a key store) and **uploads** (shared volume or swap `IFileStorageService` for blob storage).
- The rate limiter is in-memory per instance. Use a gateway-level limiter for multi-instance deployments.
- No Redis or background workers are required.

## 7. Pre-release checklist

- [ ] Initial migration generated, reviewed and committed; `dotnet ef migrations list` clean
- [ ] `dotnet test` green against SQL Server (`TASKFLOW_TEST_SQLSERVER`)
- [ ] `docs/api/openapi.v1.json` exported and the SDK contract check passing
- [ ] Real frontend walked through with the acceptance checklist in FRONTEND_API_MAPPING.md
- [ ] SMTP verified with a real mailbox (SPF/DKIM on the sending domain)
- [ ] Backups and a restore drill done
- [ ] `Seed:Enabled=false`, `OpenApi:Enabled=false`, no demo accounts in production
