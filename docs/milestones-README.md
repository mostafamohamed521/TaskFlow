# Milestones page (09-milestones)

Open through a local HTTP server (Live Server). ES modules do not load from file://.

URL: /frontend/pages/app/scheduling/milestones.html

## Files
- pages/app/scheduling/milestones.html
- css/pages/scheduling/milestones.css      (page styles + fallback shell copy, section 2)
- js/pages/scheduling/milestones.js        (controller)
- js/pages/scheduling/milestones-render.js (DOM rendering)
- js/modules/milestones/milestone-metrics.js, milestone-validation.js (pure logic)
- js/modules/dates/date-utils.js
- js/services/mock/{workspace-projects,tasks,milestones}.js
- assets/images/taskflow-logo.png

If tasks.js / workspace-projects.js / date-utils.js already exist in the project, merge instead of overwriting.

## Rules implemented
- Overdue = due date before demo today and not completed (DEMO_TODAY in date-utils.js).
- Progress = linked tasks (done 1, in progress 0.5, todo 0); completed milestones show 100%.
- Linked tasks must belong to the milestone's project (UI and service both enforce).
- Deleting a milestone never touches tasks.
- Data is in memory and resets on reload. No backend, permissions or client-portal sync.
