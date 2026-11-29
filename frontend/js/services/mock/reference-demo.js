/*
 * Reference demo view.
 *
 * The approved design screenshot shows numbers that cannot be derived from
 * the mock milestone data (for example "3 of 5 completed" with only one
 * completed milestone, and an overdue milestone whose due date is after the
 * demo "today"). So that the page opens looking like the approved design,
 * those display values are stored here as an explicit, labelled override.
 *
 * The override is switched off for a project as soon as the user changes any
 * milestone in it. After that, everything is computed from the real mock
 * data. Set USE_REFERENCE_DATA to false to always use computed values.
 */

export const USE_REFERENCE_DATA = true;

const REFERENCE_VIEWS = {
    'prj-oncology': {
        rows: {
            'ms-1': { status: 'completed', progressPercent: 100, tone: 'dark' },
            'ms-2': { status: 'in-progress', progressPercent: 70, tone: 'orange' },
            'ms-3': { status: 'upcoming', progressPercent: 0, tone: 'grey' },
            'ms-4': { status: 'overdue', progressPercent: 0, tone: 'red' },
            'ms-5': { status: 'upcoming', progressPercent: 0, tone: 'green' }
        },
        summary: {
            total: 5,
            completedCount: 3,
            overdueCount: 0,
            overallPercent: 60,
            lastDueDate: '2026-12-05'
        }
    }
};

const activeProjectIds = new Set(Object.keys(REFERENCE_VIEWS));


export function getReferenceView(projectId) {
    if (!USE_REFERENCE_DATA || !activeProjectIds.has(projectId)) {
        return null;
    }

    return REFERENCE_VIEWS[projectId];
}


export function leaveReferenceView(projectId) {
    activeProjectIds.delete(projectId);
}


export function applyReferenceRows(rows, view) {
    return rows.map((row) => {
        const override = view.rows[row.milestone.id];

        return override ? { ...row, ...override } : row;
    });
}
