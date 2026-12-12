# EF Core migrations

This folder is intentionally empty in the delivered package. The generation environment could not reach NuGet, so
`dotnet-ef` could not run, and a hand-written migration was not fabricated (see `docs/KNOWN_GAPS.md` at the repository root #1).

Generate the initial SQL Server migration and model snapshot (no database connection needed):

```bash
cd backend && ./scripts/add-initial-migration.sh        # Windows: scripts/add-initial-migration.ps1
```

This creates `*_InitialCreate.cs`, `*_InitialCreate.Designer.cs`, `TaskFlowDbContextModelSnapshot.cs` here and
`docs/database/sql/TaskFlow_InitialCreate.sql` (repository root). Review them and commit. Until then, Development startup uses `EnsureCreated`.
