# TaskFlow backend — Ahd module screen map

This folder is the .NET API host for the Time Tracking, Calendar, Gantt, and
Reports workstream. Stages 02–07 currently contain framework-independent domain
rules only. Business endpoints and persistence are not implemented here.

## Project layout

```text
backend/
  TaskFlow.Api/
    TaskFlow.Api.csproj
    Program.cs
    Modules/
      TimeTracking/README.md
      Calendar/README.md
      Gantt/README.md
      Reports/README.md
  DomainRules.Checks/
    Program.cs
```

The host intentionally has no database, `DbContext`, Identity setup, seeded
records, application services, or browser-storage integration. Do not treat
demo IDs or UI role checks as backend identity or authorization.

The pure domain rules can be checked without external test packages:

```powershell
dotnet run --project backend\DomainRules.Checks\DomainRules.Checks.csproj
dotnet build backend\TaskFlow.Api\TaskFlow.Api.csproj
```

These checks do not prove database concurrency, authorization, API behavior, or
durable persistence.

## Frontend-to-backend map

Paths are relative to the repository root. Route names below are proposed
contracts from the backend docs and require confirmation against the real
TaskFlow API before implementation.

| # | Screen | Existing frontend | Current UI filters/defaults | Proposed backend mapping |
|---|---|---|---|---|
| 1 | Time Tracking Dashboard | `frontend/js/pages/time-tracking/time-tracking-dashboard.js`; no matching standalone HTML page was found | This week by default; last week/custom range; recent-entry search | Active timer, time entries, and reports overview reads |
| 2 | Active Timer | `frontend/pages/app/time-tracking/active-timer.html`; `frontend/js/pages/time-tracking/active-timer.js` | Optional task via `?task=`; no date filters | `GET /api/v1/timer/active`; `POST /api/v1/timer/{start,pause,resume,stop}`; save reviewed entry |
| 3 | Time Entries | `frontend/pages/app/time-tracking/entries.html`; `frontend/js/pages/time-tracking/time-entries.js` | This week by default; last week, this month, last 30 days, today, all, custom; project/task/member/billable/search/sort | `GET/POST /api/v1/time-entries`; UI also edits/deletes, so those operations need an agreed contract |
| 4 | Manual Time Entry | `frontend/pages/app/time-tracking/manual-entry.html`; `frontend/js/pages/time-tracking/manual-time-entry.js` | Project/task/date required; duration or same-day start/end; overnight range is rejected | `POST /api/v1/time-entries` |
| 5 | Timesheets | `frontend/pages/app/time-tracking/timesheets.html`; `frontend/js/pages/time-tracking/timesheets.js` | Current week; week start follows preference (Monday fallback); project/member filters | `GET /api/v1/timesheets?from=...&to=...` |
| 6 | Calendar | `frontend/pages/app/calendar/index.html`; `frontend/js/pages/calendar/calendar.js` | Month by default; month/week/day; project/type default to all | `GET /api/v1/calendar/events`, plus authorized task and milestone reads |
| 7 | Create Calendar Event | Modal in `frontend/pages/app/calendar/index.html` | Project, date, start/end; end must follow start | `POST /api/v1/calendar/events`; no separate page |
| 8 | Gantt Chart | `frontend/pages/app/gantt/index.html` (inline demo script) | Static project; week scale; 28-day range with previous/next navigation | `GET /api/v1/projects/{id}/gantt` |
| 9 | Milestones | `frontend/pages/app/scheduling/milestones.html`; `frontend/js/pages/scheduling/milestones.js` | First project and all statuses by default; supports project/status filters and create/edit/delete | Project-scoped milestone reads/writes; route details need agreement for update/delete |
| 10 | Task Dependencies | `frontend/pages/app/scheduling/dependencies.html`; `frontend/js/pages/scheduling/task-dependencies.js` | First project; FS default; add/edit/remove drafts then save; cycle/self/duplicate checks | Project-scoped dependency read/write; the proposed catalog's POST-only route does not cover the UI actions |
| 11 | Reports Overview | `frontend/pages/app/reports/index.html`; `frontend/js/pages/reports/reports-overview.js` | Last 30 days by default; last 7/30 days or this month; all projects | `GET /api/v1/reports/overview` |
| 12 | Project Progress Report | `frontend/pages/app/reports/project-progress.html`; `frontend/js/pages/reports/project-progress-report.js` | All projects/statuses; first configured range (November 2025 in current demo); milestone totals are not date-filtered | `GET /api/v1/reports/project-progress` |
| 13 | Time Tracking Report | `frontend/pages/app/reports/time-tracking.html`; `frontend/js/pages/reports/time-tracking-report.js` | November 2026 by default; project/member/type/search filters | `GET /api/v1/reports/time` |
| 14 | Team Workload Report | `frontend/pages/app/reports/team-workload.html`; `frontend/js/pages/reports/team-workload-report.js` | Balanced demo scenario; all members/projects; first configured range; task-count view | `GET /api/v1/reports/team-workload` |
| 15 | Productivity Report | `frontend/pages/app/reports/productivity.html`; `frontend/js/pages/reports/productivity-report.js` | Current range (November 10–16, 2026); all projects; completed-task metric | `GET /api/v1/reports/productivity` |

## Date and time contract for future endpoints

- Exchange instants as ISO 8601 UTC timestamps with `Z`; persist/compute instants
  in UTC. Calendar inputs are converted from the selected workspace time zone
  before sending to the API.
- Keep date-only values such as task due dates and milestone due dates as
  `YYYY-MM-DD`. Do not convert a date-only value through UTC.
- Interpret date-range filters in the workspace time zone, then convert the
  inclusive start and exclusive day-after-end boundaries to UTC. The workspace
  time zone must come from the workspace contract/configuration, not the server
  machine or a browser-supplied role/identity field.
- Convert UTC instants to the workspace time zone before day/week grouping.
  Do not derive a local calendar day by taking the first 10 characters of a UTC
  timestamp. Validate ambiguous/nonexistent local times around DST transitions.
- `Africa/Cairo` is used by parts of the current demo only; it is not a
  universal backend default. The integration must use the configured workspace
  time zone. The current frontend's UTC, Cairo, and browser-local assumptions
  need reconciliation before API hookup.
- Derive timesheets and reports from authorized time-entry/task records; do not
  create a second source of totals. A zero denominator is `N/A`, not 100%.

The current domain implementation supplies a `TimeZoneInfo`-based range-boundary
helper and DST-aware local-date conversion. Callers must provide the configured
workspace time zone; there is deliberately no silent Cairo or server-local
fallback.

## Current implementation boundary

- Implemented as pure rules: timer transitions/accounting, time-entry interval
  and overlap checks, workspace-local date range boundaries, calendar-event
  invariants, milestone validation, Gantt schedule validation, and dependency
  DAG validation.
- Not implemented: API endpoints, auth/authorization, database entities or
  mappings, persistence, transactions, cross-process concurrency, CRUD, and
  task/project lookup. The next integration step needs the shared identity,
  workspace/project permission, task lookup, and persistence contracts.

## Integration gaps found in this stage

- Time/calendar/Gantt/report pages currently use mock data, in-memory state, or
  browser storage; they are not proof of API persistence.
- The time-tracking dashboard JavaScript uses `demo-timer-store`, while the
  Active Timer page uses `timer-service`; their current timer state is not one
  shared backend session.
- The Gantt page is a static demo, and the standalone dashboard HTML entry was
  not found. Create-event is a modal, not a separate route.
- The milestone and dependency screen prompts contain unrelated timer routes;
  those must not be used as their API contracts.
- The repository did not contain a `.csproj`, solution, or `TaskFlow.Api`
  source when this map was created. Therefore the proposed routes and C# DTOs
  are not verified implementations.
