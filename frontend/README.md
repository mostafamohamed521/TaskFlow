# TaskFlow - Productivity Report (Prompt 15)

Open through a local server (ES modules need HTTP), e.g. `python3 -m http.server` in `frontend/`,
then visit `/pages/app/reports/productivity.html` (add `?state=first-use` for the first-use state).

## Files
- pages/app/reports/productivity.html
- css/pages/reports/productivity-report.css
- js/pages/reports/productivity-report.js
- js/modules/reports/metrics.js, js/modules/dates/date-utils.js
- js/services/mock/{workspace-projects,tasks,time-entries}.js (stand-ins for shared owners' services)

## Metric definitions
- Tasks completed: tasks whose completedAt date (Africa/Cairo, +02:00) is inside the range.
- Planned tasks: tasks whose dueDate is inside the range. Completion rate = completed / planned.
- Logged hours: sum of timeEntries durationSeconds started in the range. Effort, not quality.
- Comparison: the immediately preceding range of equal length.

## Demo limits / missing
- Mock data only; no backend, auth, permissions, timers or real export delivery. Export is demo CSV.
- The official TaskFlow logo and icon art were not supplied: text logo and no icons are used. MISSING ART.
- Shared app shell / tokens.css not present: fallback sidebar/topbar and local tokens are used.
- Sidebar link targets are guesses; align to the real routes.
- Screenshot chart values contradict its own 48 KPI; the chart here is computed from mock data (sums to 48),
  so its line shape differs slightly (planned dips below completed on the last days).
- Rendered with headless Chromium at 1672x941 and compared by eye; not pixel-perfect. Other breakpoints untested.
