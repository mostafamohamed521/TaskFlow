#!/usr/bin/env bash
# Offline verification for machines WITHOUT NuGet access. Not part of the product build.
set -euo pipefail
cd "$(dirname "$0")"
dotnet build api/api.csproj -nologo -c Release
dotnet build unit-tests/unit-tests.csproj -nologo -c Release
dotnet build integration-tests/integration-tests.csproj -nologo -c Release
dotnet build unit-runner/unit-runner.csproj -nologo -c Release -v q
dotnet unit-runner/bin/Release/net10.0/TaskFlow.UnitTests.dll
