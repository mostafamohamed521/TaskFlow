# Offline verification harness (NOT part of the product)

Used when NuGet is unreachable (as in the environment that generated this repository). It compiles the **unchanged**
`src/` and `tests/` sources against the local .NET 10 SDK and ASP.NET Core shared framework. NuGet-only APIs (EF Core,
Identity EF stores, SqlClient, OpenAPI, xUnit, WebApplicationFactory, SQLite) are replaced by **signature stubs**
(`api/Stubs`, `test-stubs`). The unit tests are then executed by a tiny xUnit-compatible runner (`unit-runner`).

What it proves: the code compiles (syntax, types, nullability, overloads, name resolution) and the pure business rules
pass their unit tests. What it does **not** prove: anything about EF Core runtime behaviour, SQL translation, migrations,
or the integration tests. Use the real build (`scripts/verify.sh`) whenever NuGet is available. The stubs throw if they
are ever executed.

```bash
./tools/offline-verification/run.sh
```
