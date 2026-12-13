# Test and verification results

Environment: Ubuntu 24.04 container, **.NET SDK 10.0.115** (Ubuntu package), Node 22, Python 3. Run date: 2026-12-11.
**Blockers:** outbound access to `api.nuget.org` was denied by the environment's network policy (HTTP 403 from the egress
proxy), and no SQL Server instance or Docker daemon was available. Every result below is labelled with what actually ran.

## Summary

| Check | Status | Evidence |
|---|---|---|
| `dotnet restore TaskFlow.slnx` | **FAILED (environment)**: NU1301, NuGet unreachable | log below |
| `dotnet build -c Release` (real NuGet packages) | **NOT RUN**: needs restore | — |
| Type-check of **all API source** (72 .cs files) against the .NET 10 SDK + ASP.NET Core shared framework, with signature stubs standing in for EF Core / Identity.EF / SqlClient / OpenApi | **PASSED**: 0 errors, 0 warnings | `backend/tools/offline-verification/api` |
| Type-check of the **unit test** project (stubs for xUnit attributes/Assert) | **PASSED**: 0 errors (2 warnings, both from the stub declarations) | `backend/tools/offline-verification/unit-tests` |
| Type-check of the **integration test** project (stubs for WebApplicationFactory, TestHost, SQLite, SqlClient builder) | **PASSED**: 0 errors (1 stub warning) | `backend/tools/offline-verification/integration-tests` |
| **Execution** of the unit tests with a minimal xUnit-compatible runner (real API logic; EF code paths are not used by these tests) | **PASSED: 129/129 cases** | `backend/tools/offline-verification/unit-runner` |
| Mutation check of that runner (2 injected faults in `PermissionRules` / `DependencyGraph`) | **Detected: 127 passed, 2 failed**; restored to 129/129 | see below |
| `dotnet test` unit tests under real xUnit | **NOT RUN**: needs restore | — |
| `dotnet test` integration tests (61 methods, all 159 routes) | **NOT RUN**: needs restore (EF Core, SQLite provider, Mvc.Testing) | — |
| Integration tests against SQL Server | **NOT RUN**: no SQL Server | — |
| `dotnet ef migrations add/list`, `database update` | **NOT RUN**: dotnet-ef and the Design package need NuGet. No migration files are included (see KNOWN_GAPS #1). | — |
| API smoke test over HTTP / OpenAPI export | **NOT RUN**: the API cannot start without the real EF Core assemblies | — |
| SDK ↔ controller contract check (`check-sdk-contract.mjs`) | **PASSED**: 161 SDK calls → 159 server routes, 0 mismatches | log below |
| `node --check` on all SDK, example and contract-test JS (+ 6 inline page modules) | **PASSED** | log below |
| Route coverage by integration test source | **159 / 159 routes referenced** (static analysis, not execution) | `backend/scripts/route_inventory.py` |
| Source audit: TODO / FIXME / NotImplementedException / empty `.cs` / hardcoded passwords | **none found** | below |
| ZIP integrity (`unzip -t`) + fresh-extract rebuild of the offline harness + contract check | **PASSED**: 154 files, no `bin/`/`obj/`/`.env`/dev settings | see below |

### Bugs found and fixed through this verification

- Test helper class `Api` was shadowed by the `TaskFlow.Api` namespace inside `TaskFlow.IntegrationTests` (CS0234 ×140). Renamed to `TestApi`.
- `ApiResult.Guid(string)` shadowed `System.Guid` inside the record (CS0119). Renamed to `GuidOf`.
- The rate limiter captured limits at startup, so tests and configuration reloads could not change them. It now reads `SecuritySettings` from DI per partition.
- The contract checker normalised `${id}` in the wrong order (a false failure in the checker itself). Fixed.
- `CreateWorkspaceRequest` unit test assumed `IValidatableObject` runs after attribute errors (it does not). Split into independent assertions.

## What "type-checked with stubs" means

`backend/tools/offline-verification/` compiles the **unchanged shipped source files** with the real C# 14 compiler, the real
.NET 10 BCL and the real ASP.NET Core 10 shared framework (MVC, Identity core, Antiforgery, rate limiting, health checks,
Data Protection, DataAnnotations). Only the NuGet-only APIs (EF Core, `IdentityDbContext`, `AddEntityFrameworkStores`,
SqlClient, OpenAPI, xUnit, WebApplicationFactory) are replaced by stub declarations that mirror their public signatures.
This catches syntax, typing, nullability, overload and name-resolution errors. It **cannot** catch:
EF Core query-translation failures at runtime, model-validation errors (e.g. relationship configuration), migration
problems, or any behaviour of the real packages. Those need `dotnet test` with real packages, which is the first item
in KNOWN_GAPS.

## Raw command log

```text
$ dotnet --info | head -8
.NET SDK:
 Version:           10.0.115
 Commit:            8e0f8ed231
 Workload version:  10.0.100-manifests.ad9f6d83
 MSBuild version:   18.0.37+8e0f8ed23

Runtime Environment:
 OS Name:     ubuntu
[exit 0]

$ timeout 200 dotnet restore TaskFlow.slnx
/home/claude/TaskFlow/backend/tests/TaskFlow.IntegrationTests/TaskFlow.IntegrationTests.csproj : error NU1301: Unable to load the service index for source https://api.nuget.org/v3/index.json. [/home/claude/TaskFlow/TaskFlow.slnx]
/home/claude/TaskFlow/backend/tests/TaskFlow.IntegrationTests/TaskFlow.IntegrationTests.csproj : error NU1301:   The proxy tunnel request to proxy 'http://127.0.0.1:40035/' failed with status code '403'." [/home/claude/TaskFlow/TaskFlow.slnx]
/home/claude/TaskFlow/backend/tests/TaskFlow.UnitTests/TaskFlow.UnitTests.csproj : error NU1301: Unable to load the service index for source https://api.nuget.org/v3/index.json. [/home/claude/TaskFlow/TaskFlow.slnx]
/home/claude/TaskFlow/backend/tests/TaskFlow.UnitTests/TaskFlow.UnitTests.csproj : error NU1301:   The proxy tunnel request to proxy 'http://127.0.0.1:40035/' failed with status code '403'." [/home/claude/TaskFlow/TaskFlow.slnx]
  Failed to restore /home/claude/TaskFlow/backend/tests/TaskFlow.IntegrationTests/TaskFlow.IntegrationTests.csproj (in 6.97 sec).
  Failed to restore /home/claude/TaskFlow/backend/tests/TaskFlow.UnitTests/TaskFlow.UnitTests.csproj (in 42.69 sec).
[exit 1]

$ cd /home/claude/cc && dotnet build -nologo --no-incremental -c Release
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:06.35
[exit 0]

$ cd /home/claude/cc-tests/unit && dotnet build -nologo --no-incremental -c Release
    2 Warning(s)
    0 Error(s)

Time Elapsed 00:00:06.56
[exit 0]

$ cd /home/claude/cc-tests/int && dotnet build -nologo --no-incremental -c Release
    1 Warning(s)
    0 Error(s)

Time Elapsed 00:00:07.01
[exit 0]

$ cd /home/claude/cc-run && dotnet build -nologo -c Release -v q && dotnet bin/Release/net10.0/TaskFlow.UnitTests.dll

Time Elapsed 00:00:02.07
Executed 129 unit test cases: 129 passed, 0 failed.
[exit 0]

$ node backend/frontend-api-sdk/contract-tests/check-sdk-contract.mjs
Server routes: 159
SDK calls:     161 (154 distinct routes)
Server routes without an SDK wrapper (5):
  GET /auth/csrf-token
  GET /reports/time/export
  GET /users/{}/avatar
  GET /workspaces/{}/icon
  POST /auth/csrf-token
OpenAPI cross-check skipped: docs/openapi.v1.json not present (export it from /openapi/v1.json of a running API).

CONTRACT CHECK PASSED
[exit 0]

$ for f in backend/frontend-api-sdk/js/*.js backend/frontend-api-sdk/integration-examples/*.js backend/frontend-api-sdk/contract-tests/*.mjs; do node --check $f || echo FAIL $f; done; echo 'node --check: all files OK'
node --check: all files OK
[exit 0]

$ python3 backend/scripts/route_inventory.py | head -1
<!-- generated by backend/scripts/route_inventory.py: 159 routes, 159 referenced by integration tests -->
[exit 0]

$ bash -n backend/scripts/*.sh && echo 'shell scripts: syntax OK'
shell scripts: syntax OK
[exit 0]
```

### Mutation check of the offline unit-test runner

```text
(PermissionRules: Member granted EditSettings; DependencyGraph: self-link not treated as a cycle)
FAIL DependencyGraphTests.Self_dependency_is_a_cycle(): AssertFailed: Expected true
FAIL PermissionRulesTests.Workspace_role_matrix(EditSettings, True, True, False, False): AssertFailed: Equal failed. Expected False Actual True
Executed 129 unit test cases: 127 passed, 2 failed.
(after restoring the original files)
Executed 129 unit test cases: 129 passed, 0 failed.
```

### Source audit

```text
$ grep -rnE "TODO|FIXME|NotImplementedException|HACK|XXX" --include=*.cs --include=*.js .   → none
$ find . -name "*.cs" -size -200c                                                          → none
$ grep -rniE 'password\s*=\s*"[^"<{_]' src                                                   → none
C# files: 83 (src + tests), ~11,900 lines; API ~9,800 lines; 159 HTTP actions; 16 modules
```

## To reproduce the full verification on a normal machine

```bash
./backend/scripts/add-initial-migration.sh                        # generates Data/Migrations (one time)
export TASKFLOW_TEST_SQLSERVER="Server=localhost,1433;User Id=sa;Password=<pwd>;TrustServerCertificate=True"
./backend/scripts/verify.sh                                       # restore, Release build, unit + integration tests, ef list, SDK checks
./backend/scripts/export-openapi.sh                               # docs/openapi.v1.json + OpenAPI cross-check
```
Record the outputs here and replace every **NOT RUN** above.

## Packaging integrity

```text
$ unzip -t -q TaskFlow_Complete_Backend_Source.zip
No errors detected in compressed data of TaskFlow_Complete_Backend_Source.zip.
$ unzip -Z1 TaskFlow_Complete_Backend_Source.zip | grep -v '/$' | wc -l      → 154 files (87 .cs)
$ unzip -Z1 … | grep -E "/(bin|obj)/|appsettings.Development.json$"          → none (only example.env, a placeholder template)
Fresh extraction → backend/tools/offline-verification/run.sh → 4 projects 0 errors; 129/129 unit cases passed
Fresh extraction → node backend/frontend-api-sdk/contract-tests/check-sdk-contract.mjs → CONTRACT CHECK PASSED
```

