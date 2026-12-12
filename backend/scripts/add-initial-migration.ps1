# Generates the EF Core InitialCreate migration + model snapshot for SQL Server (Windows / PowerShell).
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

dotnet tool update --global dotnet-ef --version "10.*"
if ($LASTEXITCODE -ne 0) { dotnet tool install --global dotnet-ef --version "10.*" }

dotnet restore TaskFlow.slnx
dotnet ef migrations add InitialCreate `
  --project src/TaskFlow.Api/TaskFlow.Api.csproj `
  --startup-project src/TaskFlow.Api/TaskFlow.Api.csproj `
  --output-dir Data/Migrations

New-Item -ItemType Directory -Force -Path ../docs/database/sql | Out-Null
dotnet ef migrations script --idempotent `
  --project src/TaskFlow.Api/TaskFlow.Api.csproj `
  --output ../docs/database/sql/TaskFlow_InitialCreate.sql

dotnet ef migrations list --project src/TaskFlow.Api/TaskFlow.Api.csproj
Write-Host "Review src/TaskFlow.Api/Data/Migrations/*_InitialCreate.cs before committing."
