# Task Dependencies page (10-task-dependencies)

Open through a local HTTP server (Live Server): /frontend/pages/app/scheduling/dependencies.html
Read-only demo role: add ?role=viewer to the URL.

## Files
- pages/app/scheduling/dependencies.html
- css/pages/scheduling/task-dependencies.css   (page styles + fallback shell copy, section 2)
- js/pages/scheduling/task-dependencies.js, task-dependencies-render.js
- js/modules/dependencies/dependency-graph.js, dependency-validation.js
- js/services/mock/dependencies.js, tasks.js (5 oncology tasks added), workspace-projects.js
- js/modules/dates/date-utils.js

If tasks.js / workspace-projects.js / date-utils.js already exist, merge instead of overwriting.

## Rules implemented
- No self-dependency, no duplicate edge, cycles rejected by graph traversal (X -> Y -> X and longer chains).
- Only tasks of the selected project can be linked.
- Add / edit type / remove (with confirmation) work on an unsaved draft; Save Changes commits to the in-memory demo data.
- Nothing reschedules tasks automatically.

## Demo limits
- Data is in memory and resets on reload. No backend or real permissions.
- The Gantt page (gantt.html) still uses its own inline sample data. To make "Removing a link updates Gantt" true, the Gantt must read listDependencies() from services/mock/dependencies.js. Not wired yet.
