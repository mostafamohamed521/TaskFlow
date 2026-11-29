# TaskFlow - Reports Overview (demo)

Run the frontend through a local HTTP server (ES modules require HTTP), then open
`/pages/app/reports/index.html`. The page uses local mock project, task, and time-entry
data from `js/services/mock/`; all report values are calculated in the browser.

The overview supports last-7-days, last-30-days, and this-month filters, plus project
filtering, chart details, CSV export, and a no-data demo state (`?state=nodata`).

Report category links point to the local detail pages. The Workload category uses
`pages/app/reports/team-workload.html`.
