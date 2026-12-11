# Gantt module

Screen coverage: Gantt chart, milestones, and task dependencies.

Pure milestone, schedule, and dependency-DAG rules are implemented under
`Domain`; no endpoint, storage, or demo seed is present.

Planned future organization: `Controllers`, `Contracts`, `Services`, and
`Entities`. Task/project records remain owned by their respective modules;
dependency validation rejects self-links, duplicates, cross-project links, and
cycles. Persisted task and project ownership still needs the shared modules.
