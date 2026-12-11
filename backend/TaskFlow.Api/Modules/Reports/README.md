# Reports module

Screen coverage: reports overview, project progress, time tracking, team
workload, and productivity.

Reports are authorized read models derived from task and time-entry data; they
are not independently persisted by default. This screen-map stage deliberately
adds no report endpoint, stored aggregate, or demo seed.

Planned organization: `Controllers`, `Contracts`, and `Services`. Authorization
must constrain source rows before grouping or aggregation. Zero denominators
are represented as `N/A`.
