#!/usr/bin/env bash
# Full local verification. Set TASKFLOW_TEST_SQLSERVER to run integration tests against real SQL Server, e.g.
#   export TASKFLOW_TEST_SQLSERVER="Server=localhost,1433;User Id=sa;Password=...;TrustServerCertificate=True"
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== dotnet --info";            dotnet --info | head -n 12
echo "== restore";                  dotnet restore TaskFlow.slnx
echo "== build (Release)";          dotnet build TaskFlow.slnx -c Release --no-restore
echo "== unit tests";               dotnet test tests/TaskFlow.UnitTests -c Release --no-build --logger "trx;LogFileName=unit.trx"
echo "== integration tests (${TASKFLOW_TEST_SQLSERVER:+SQL Server}${TASKFLOW_TEST_SQLSERVER:-SQLite fallback})"
dotnet test tests/TaskFlow.IntegrationTests -c Release --no-build --logger "trx;LogFileName=integration.trx"
echo "== EF migrations";            dotnet ef migrations list --project src/TaskFlow.Api/TaskFlow.Api.csproj || echo "dotnet-ef not installed (see scripts/add-initial-migration.sh)"
echo "== SDK contract";             node frontend-api-sdk/contract-tests/check-sdk-contract.mjs
for f in frontend-api-sdk/js/*.js; do node --check "$f"; done
echo "== route inventory";          python3 scripts/route_inventory.py | head -n 1
echo "== frontend checks";           ../frontend/tests/run-all.sh
echo "ALL CHECKS COMPLETED"
