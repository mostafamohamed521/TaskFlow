// Mock only. One canonical time-entry collection; reports derive hours from it.
const HOURS = [
    { projectId: 'p-oncology', current: [8, 8, 8, 8, 8, 8, 4], previous: [7, 7, 7, 7, 7, 7, 6] },
    { projectId: 'p-frontend', current: [6, 6, 6, 6, 6, 6, 4], previous: [5, 5, 5, 5, 5, 5, 6] },
    { projectId: 'p-marketing', current: [4, 4, 4, 4, 4, 4, 4], previous: [4, 4, 4, 4, 4, 4, 3] }
];

function addDays(key, days) {
    const date = new Date(`${key}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}

function buildEntries(item) {
    const entries = [];

    [[item.current, '2026-11-10'], [item.previous, '2026-11-03']].forEach(([hours, start]) => {
        hours.forEach((value, dayIndex) => {
            entries.push({
                id: `te-${item.projectId}-${start}-${dayIndex}`,
                projectId: item.projectId,
                source: 'manual',
                startedAt: `${addDays(start, dayIndex)}T09:00:00+02:00`,
                durationSeconds: value * 3600
            });
        });
    });

    return entries;
}

export const timeEntries = HOURS.flatMap(buildEntries);

/* API mode: the sample entries are replaced by the workspace's real time entries. */
if ((await import('../../api/client.js')).isApiMode()) {
    const module = await import('../api/live-time-data.js');
    const live = await module.hydrate().catch(() => null);

    if (live) timeEntries.splice(0, timeEntries.length, ...module.toReportEntries(live));
}
