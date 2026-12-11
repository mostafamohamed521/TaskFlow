# TimeTracking module

Screen coverage: dashboard, active timer, time entries, manual entry, and
timesheets.

The next implementation stages own `TimeEntry` and `TimerSession` workflows.
Only pure domain types and rules are present (`TimerStateMachine`,
`TimeEntryRules`, and workspace date-range conversion). They do not persist
state or supply identity/authorization.

Planned future organization: `Controllers`, `Contracts`, `Services`, and
`Entities`. All time reads/writes must use authenticated server identity and
authorized workspace/project scope. A real service/API requires the shared
Identity, project membership, and persistence contracts.
