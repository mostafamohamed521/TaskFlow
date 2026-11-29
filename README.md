# TaskFlow - Team Workload Report (Prompt 14)

Demo implementation in HTML5, CSS3 and Vanilla JS ES Modules. No build tool, no framework.

## Files
| Purpose | Path |
|---|---|
| Page | frontend/pages/app/reports/team-workload.html |
| Page CSS | frontend/css/pages/reports/team-workload-report.css |
| Controller | frontend/js/pages/reports/team-workload-report.js |
| Metrics (pure) | frontend/js/modules/reports/metrics.js |
| Date helpers (UTC) | frontend/js/modules/dates/date-utils.js |
| Mock data | frontend/js/services/mock/workspace-projects.js, tasks.js, time-entries.js |
| Demo scenarios | frontend/js/services/mock/report-scenarios.js |

Merge rule: if Ahmed/Alaa already have the mock services, delete the copies here and point the imports at theirs. Do not keep two copies.

## Run
ES modules need HTTP: `cd frontend && python3 -m http.server 8000`, then open
`http://localhost:8000/pages/app/reports/team-workload.html`.

## Business rules
- Multi-assigned task: counted once per assignee in rows, once in team totals.
- Due soon: not completed and due 0-2 days after the demo date (2026-11-13, UTC).
- Overloaded: assigned count above 1.5 x team average. Count only, not capacity.
- Logged hours come from time entries; no utilization or productivity claims.

## States (use the "Demo data scenario" selector)
Balanced, overloaded by count, solo workspace, team with no tasks (also "Last week" range), no estimates, limited permissions (viewer).

## Verified
Derived totals checked in Node for every scenario: 4 members, 24 tasks, 120 h estimated, 232 h logged; rows 6/5/1, 5/4/1, 7/6/1, 6/3/2.

## Not done / limitations
- Not opened in a browser, so no screenshot comparison and no responsive test at the 8 widths yet. Do not call it pixel-perfect.
- Logo: uses frontend/assets/images/brand/taskflow-logo.png. If it looks wrong on the dark sidebar, try taskflow-logo-tagline.png or taskflow-logo-report.png in the same folder.
- Icons are inline SVG (stroke style), drawn to resemble the reference. Swap in the brand icon set if one exists.
- Shared tokens, app shell, toast and modal components were not available; page tokens use var(--tf-color-*, fallback) and a local toast. Sidebar link paths are assumed.
- The screenshot shows "Total Estimated 120 h" next to "Total Hours 232 h". Here they are labelled Estimated vs Logged. Its "70% workload" tip is dropped because there is no capacity data.
- Bars are derived from task statuses (dark = completed, light green = in progress, orange = due soon and not started, grey = not started), scaled to 1.5 x the largest member total. Proportions can differ slightly from the reference.
- No export, no real auth/permissions, no backend. Everything is demo data in the browser.
