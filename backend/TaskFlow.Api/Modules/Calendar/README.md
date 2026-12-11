# Calendar module

Screen coverage: calendar and the create-event modal.

Pure event invariants are implemented in `CalendarEventRules`; no endpoint,
storage, or demo seed is present.

Planned future organization: `Controllers`, `Contracts`, and `Services`. API
instants will be UTC; date-range views use the configured workspace time zone.
