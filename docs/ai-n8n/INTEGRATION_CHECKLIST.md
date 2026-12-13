# Integration Checklist

- [x] Read actual uploaded frontend HTML/CSS for Create Project and Overview.
- [x] Preserve existing page structure, colors, classes, branding, and existing scripts.
- [x] Add isolated CSS and JS only on two selected pages.
- [x] Add safe DOM rendering using `textContent`, not AI-generated HTML injection.
- [x] Add explicit user review before task creation.
- [x] Add ASP.NET Core Controller/DTOs/n8n HttpClient C# source.
- [x] Add n8n workflow export JSON for both features.
- [x] Add CSRF token endpoint and fetch logic for cookie-authenticated POST.
- [x] Avoid frontend keys; use webhook header secret server-side.
- [x] Use safe 501 fallback when SQL Server adapter is missing.
- [ ] Copy AI C# files into the real full backend repository (source missing from uploaded ZIP).
- [ ] Wire `Program.cs` with `AddTaskFlowAi()` and existing Identity.
- [ ] Implement `ITaskFlowAiDomainAdapter` using existing entity names and permissions.
- [ ] Configure n8n credentials and URLs.
- [ ] Deploy/activate n8n workflows.
- [ ] Run `dotnet build` / `dotnet test` with restored backend sources.
- [ ] Browser test visual alignment and all actions against live services.
- [ ] Verify real project permissions, actual task saving, and real project summaries.

Important: The checkbox completion state reflects verified work performed on this package only, not live server testing.
