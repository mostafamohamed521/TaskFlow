/* ========================================
   MOCK DASHBOARD SERVICE (sample data)
   Fixed sample numbers for the Overview until the
   Projects and Tasks modules provide real data.
   Replace getDashboardData() with an API call later.
======================================== */

const STATS = {
    month: {
        total: { value: 24, delta: 12 },
        inProgress: { value: 10, delta: 25 },
        completed: { value: 8, delta: 60 },
        overdue: { value: 2, delta: -50 }
    },

    last7: {
        total: { value: 11, delta: 10 },
        inProgress: { value: 7, delta: 17 },
        completed: { value: 3, delta: 50 },
        overdue: { value: 1, delta: -50 }
    }
};

const PROGRESS = {
    week: { completed: 8, inProgress: 10, notStarted: 6, percent: 33, shares: [33, 42, 25] },
    month: { completed: 12, inProgress: 8, notStarted: 4, percent: 50, shares: [50, 33, 17] }
};

const PROJECTS = [
    { name: "ResistMap Platform", description: "Resistance mapping web platform", percent: 85, color: "#1F7A3A", tint: "#DCEFD8" },
    { name: "Globiq MVP", description: "Product design and first release", percent: 60, color: "#7C4DDB", tint: "#EEE7FB" },
    { name: "DeltaGuard", description: "Security monitoring dashboard", percent: 40, color: "#F29A1F", tint: "#FDEBD3" },
    { name: "TaskFlow Web App", description: "Main web application and UI design", percent: 90, color: "#1F5FD1", tint: "#DFE8FA" },
    { name: "Client Onboarding Kit", description: "Onboarding templates and design assets", percent: 25, color: "#C96F4A", tint: "#F8E3D8" },
    { name: "Internal Wiki", description: "Team knowledge base and documentation", percent: 70, color: "#2E7D32", tint: "#DCEFD8" }
];

const TASKS = [
    { title: "Finalize the UI for Account Settings", status: "done", due: 0 },
    { title: "Integrate user preferences with API", status: "progress", due: 0 },
    { title: "Review and update project documentation", status: "progress", due: 1 },
    { title: "Fix responsive layout issues (Mobile)", status: "todo", due: 2 },
    { title: "Prepare demo for the weekly review", status: "todo", due: 3 },
    { title: "Write release notes for version 1.2", status: "todo", due: 5 },
    { title: "Review the design system for next sprint", status: "todo", due: 6 }
];

const PRODUCTIVITY = [3, 4, 4, 5, 5, 6, 6, 5, 7, 9, 11, 13, 15, 18];


// Fixed demo date so the sample data always reads the same.
export const DEMO_TODAY = new Date(2026, 10, 12);


function wait(milliseconds = 250) {
    return new Promise((resolve) => {
        window.setTimeout(resolve, milliseconds);
    });
}


function lastDays(count) {
    const today = new Date(DEMO_TODAY);

    return Array.from({ length: count }, (_, index) => {
        const day = new Date(today);

        day.setDate(today.getDate() - (count - 1 - index));

        return day;
    });
}


export async function getDashboardData({ range = "month", progressPeriod = "week", days = 7 } = {}) {
    await wait();

    const values = PRODUCTIVITY.slice(-days);

    return {
        stats: STATS[range] || STATS.month,
        progress: PROGRESS[progressPeriod] || PROGRESS.week,
        projects: PROJECTS,
        tasks: TASKS,
        productivity: lastDays(days).map((date, index) => ({
            date,
            value: values[index]
        }))
    };
}


export function getRangeDates(range) {
    const end = new Date(DEMO_TODAY);
    const start = new Date(end);

    if (range === "last7") {
        start.setDate(end.getDate() - 6);
    } else {
        start.setDate(1);
    }

    return { start, end };
}
