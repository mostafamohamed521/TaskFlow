# Local setup

## Prerequisites
.NET SDK 10.0.100+, SQL Server 2019+ (or Docker), Node 20+ (SDK contract check and frontend checks only), internet access to NuGet.

## Steps
```bash
cd backend
cp example.env .env                       # set MSSQL_SA_PASSWORD (git-ignored)
docker compose up -d sqlserver

cd src/TaskFlow.Api
dotnet user-secrets set "ConnectionStrings:TaskFlow" "Server=localhost,1433;Database=TaskFlow_Dev;User Id=sa;Password=<pwd>;TrustServerCertificate=True"
dotnet user-secrets set "Seed:DemoPassword" "<8+ chars, upper/lower/digit>"
cd ../..

dotnet restore TaskFlow.slnx
dotnet build TaskFlow.slnx
./scripts/add-initial-migration.sh        # one time; Windows: scripts/add-initial-migration.ps1
dotnet run --project src/TaskFlow.Api      # http://localhost:5080
```

`appsettings.Development.json` (committed, no secrets) turns on: migrations at startup, demo seed, OpenAPI, the
development e-mail sink (`App_Data/dev-emails/*.txt`), CORS for `http://localhost:5500`, and `SameAsRequest` cookies.

| URL | Purpose |
|---|---|
| `GET /openapi/v1.json` | OpenAPI document (Development) |
| `GET /health/live`, `/health/ready` | liveness / database readiness |
| `backend/src/TaskFlow.Api/TaskFlow.Api.http` | request samples |

Demo users (password = your `Seed:DemoPassword`): owner@, admin@, member@, viewer@, client@taskflow.local.

## Frontend during development
The frontend is in `frontend/` (it already contains a copy of the SDK). Serve that folder on `http://localhost:8000` or `http://localhost:5500` (both allowed by CORS).
**Full step-by-step guide with troubleshooting: [RUN_FULL_PROJECT.md](RUN_FULL_PROJECT.md).** Wiring details:
[../frontend-integration/FRONTEND_INTEGRATION_GUIDE.md](../frontend-integration/FRONTEND_INTEGRATION_GUIDE.md).

## User secrets / environment variables
Never put passwords in `appsettings*.json`. Use `dotnet user-secrets` locally and environment variables
(`ConnectionStrings__TaskFlow`, `Email__Smtp__Password`, …) in production. See [DEPLOYMENT.md](DEPLOYMENT.md).
