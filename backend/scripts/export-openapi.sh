#!/usr/bin/env bash
# Starts the API (Development, OpenAPI enabled), downloads the OpenAPI document to ../docs/api/openapi.v1.json, stops the API.
# Fetching the document does not touch the database, so a connection string placeholder is enough.
set -euo pipefail
cd "$(dirname "$0")/.."
export ASPNETCORE_ENVIRONMENT=Development
export OpenApi__Enabled=true
export Database__ApplyMigrationsOnStartup=false
export Seed__Enabled=false
export ConnectionStrings__TaskFlow="${ConnectionStrings__TaskFlow:-Server=localhost;Database=unused;TrustServerCertificate=True}"

dotnet run --project src/TaskFlow.Api --no-launch-profile --urls http://127.0.0.1:5099 > /tmp/taskflow-openapi.log 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:5099/openapi/v1.json -o ../docs/api/openapi.v1.json 2>/dev/null; then
    echo "Wrote ../docs/api/openapi.v1.json ($(wc -c < ../docs/api/openapi.v1.json) bytes)"
    node frontend-api-sdk/contract-tests/check-sdk-contract.mjs
    exit 0
  fi
  sleep 1
done
echo "API did not start; see /tmp/taskflow-openapi.log" >&2
exit 1
