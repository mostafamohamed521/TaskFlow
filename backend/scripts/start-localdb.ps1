<#
.SYNOPSIS
    Starts TaskFlow on Windows using SQL Server LocalDB (no Docker required).
.DESCRIPTION
    Applies EF Core migrations / seeds demo data using user-secrets (without putting passwords in source files),
    starts the TaskFlow ASP.NET Core API on http://localhost:5080, and serves the static frontend on http://localhost:5500.
#>
param(
    [int]$ApiPort = 5080,
    [int]$FrontendPort = 5500,
    [switch]$OpenBrowser
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$ApiProj = Join-Path $RepoRoot "backend\src\TaskFlow.Api"
$FrontendDir = Join-Path $RepoRoot "frontend"
$LocalDbConn = "Server=(localdb)\MSSQLLocalDB;Database=TaskFlow_Dev;Trusted_Connection=True;TrustServerCertificate=True"

Write-Host "TaskFlow LocalDB Launcher" -ForegroundColor Cyan
Write-Host "Repo: $RepoRoot"

# Ensure ConnectionStrings:TaskFlow is set in user-secrets if not already configured
$secrets = dotnet user-secrets list --project $ApiProj 2>$null
if (-not ($secrets -match "ConnectionStrings:TaskFlow")) {
    Write-Host "Configuring default LocalDB connection string in user-secrets..."
    dotnet user-secrets set "ConnectionStrings:TaskFlow" $LocalDbConn --project $ApiProj | Out-Null
}
if (-not ($secrets -match "Seed:DemoPassword")) {
    Write-Host "NOTE: Seed:DemoPassword is not set in user-secrets. Set one with:" -ForegroundColor Yellow
    Write-Host "  dotnet user-secrets set `"Seed:DemoPassword`" `"<12+ char strong password>`" --project `"$ApiProj`""
}

Write-Host "Starting ASP.NET Core API on http://localhost:$ApiPort ..." -ForegroundColor Green
$apiJob = Start-Process -FilePath "dotnet" -ArgumentList @("run", "--project", $ApiProj, "--urls", "http://localhost:$ApiPort") -PassThru

Write-Host "Starting static frontend server on http://localhost:$FrontendPort ..." -ForegroundColor Green
$pyCmd = Get-Command py -ErrorAction SilentlyContinue
if ($pyCmd) {
    $webJob = Start-Process -FilePath $pyCmd.Source -ArgumentList @("-m", "http.server", "$FrontendPort", "--directory", $FrontendDir) -PassThru
} else {
    Write-Host "Python launcher ('py') not found; start VS Code Live Server on port $FrontendPort pointing to $FrontendDir." -ForegroundColor Yellow
    $webJob = $null
}

if ($OpenBrowser) {
    Start-Process "http://localhost:$FrontendPort/index.html"
}

Write-Host ""
Write-Host "API:      http://localhost:$ApiPort/openapi/v1.json"
Write-Host "Frontend: http://localhost:$FrontendPort/index.html (use 'localhost', not '127.0.0.1')"
Write-Host "Press Enter to stop background processes..."
Read-Host | Out-Null

if ($apiJob -and -not $apiJob.HasExited) { Stop-Process -Id $apiJob.Id -Force }
if ($webJob -and -not $webJob.HasExited) { Stop-Process -Id $webJob.Id -Force }
