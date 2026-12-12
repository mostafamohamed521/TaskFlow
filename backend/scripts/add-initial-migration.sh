#!/usr/bin/env bash
# Generates the EF Core InitialCreate migration + model snapshot for SQL Server.
# Needs network access to NuGet (dotnet-ef tool + EF Core Design package). No database connection is required.
set -euo pipefail
cd "$(dirname "$0")/.."

dotnet tool update --global dotnet-ef --version "10.*" >/dev/null 2>&1 || dotnet tool install --global dotnet-ef --version "10.*"
export PATH="$PATH:$HOME/.dotnet/tools"

dotnet restore TaskFlow.slnx
dotnet ef migrations add InitialCreate \
  --project src/TaskFlow.Api/TaskFlow.Api.csproj \
  --startup-project src/TaskFlow.Api/TaskFlow.Api.csproj \
  --output-dir Data/Migrations

# Idempotent SQL script for DBAs / production deployments
dotnet ef migrations script --idempotent \
  --project src/TaskFlow.Api/TaskFlow.Api.csproj \
  --output ../docs/database/sql/TaskFlow_InitialCreate.sql

dotnet ef migrations list --project src/TaskFlow.Api/TaskFlow.Api.csproj
echo "Review src/TaskFlow.Api/Data/Migrations/*_InitialCreate.cs before committing."
