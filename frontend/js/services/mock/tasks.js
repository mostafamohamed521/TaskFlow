// Mock only. Deterministic: the daily counts below are the single source for all totals.
// Current period 2026-11-10..16, previous period 2026-11-03..09 (workspace timezone +02:00).
// Tasks are paired by order: the n-th completion day goes with the n-th due day.
// Extra due days with no completion day are planned tasks that are still open.
const CURRENT_START = '2026-11-10';
const PREVIOUS_START = '2026-11-03';

const PLAN = [
    {
        projectId: 'p-oncology',
        completed: [2, 3, 3, 4, 3, 3, 2],
        due: [3, 3, 3, 4, 3, 2, 2],
        previous: [2, 2, 3, 3, 2, 2, 2]
    },
    {
        projectId: 'p-frontend',
        completed: [2, 2, 3, 3, 3, 2, 1],
        due: [2, 3, 3, 4, 4, 1, 1],
        previous: [2, 2, 3, 3, 2, 2, 1]
    },
    {
        projectId: 'p-marketing',
        completed: [1, 2, 2, 2, 2, 1, 2],
        due: [1, 2, 3, 2, 2, 2, 0],
        previous: [1, 2, 2, 2, 2, 2, 1]
    }
];

function addDays(key, days) {
    const date = new Date(`${key}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}

function expandDays(counts, start) {
    return counts.flatMap((count, dayIndex) => Array(count).fill(addDays(start, dayIndex)));
}

function buildTask(projectId, number, dueDate, completedDate) {
    return {
        id: `t-${projectId}-${number}`,
        projectId,
        title: `Task ${number}`,
        dueDate,
        status: completedDate ? "done" : "not_started",
        completedAt: completedDate ? `${completedDate}T15:00:00+02:00` : null,
        estimateMinutes: projectId === 'p-frontend' && number % 7 === 0 ? null : 60
    };
}

function buildProjectTasks(plan) {
    const completedDays = expandDays(plan.completed, CURRENT_START);
    const dueDays = expandDays(plan.due, CURRENT_START);
    const previousDays = expandDays(plan.previous, PREVIOUS_START);
    const tasks = dueDays.map((due, i) => buildTask(plan.projectId, i + 1, due, completedDays[i] || null));

    previousDays.forEach((day, i) => {
        tasks.push(buildTask(plan.projectId, dueDays.length + i + 1, day, day));
    });

    return tasks;
}

const scheduledTasks = [
    ['tsk-120','prj-website','Design Homepage','2026-11-03','2026-11-08','done','Website Redesign'],
    ['tsk-121','prj-website','Develop Frontend','2026-11-09','2026-11-12','in_progress','Website Redesign'],
    ['tsk-122','prj-website','Test Website','2026-11-13','2026-11-15','not_started','Website Redesign'],
    ['tsk-123','prj-website','Deploy to Production','2026-11-16','2026-11-18','not_started','Website Redesign'],
    ['tsk-130','prj-oncology','Design new homepage','2026-11-03','2026-11-04','done','Website Redesign'],
    ['tsk-131','prj-oncology','Develop responsive layout','2026-11-04','2026-11-06','in_progress','Website Redesign'],
    ['tsk-132','prj-oncology','Test across devices','2026-11-05','2026-11-06','not_started','Website Redesign'],
    ['tsk-133','prj-oncology','Integrate payment gateway','2026-11-04','2026-11-05','in_progress','API Integration'],
    ['tsk-134','prj-oncology','Update API documentation','2026-11-05','2026-11-06','not_started','API Integration'],
    ['tsk-135','prj-internal','Design Dashboard UI','2026-11-09','2026-11-09','in_progress','Design'],
    ['tsk-136','prj-internal','Fix Responsive Issues','2026-11-13','2026-11-13','not_started','Development']
].map(([id,projectId,title,startDate,dueDate,status,group])=>({id,projectId,title,startDate,dueDate,status,group,assigneeIds:[],completedAt:status==='done'?`${dueDate}T15:00:00+02:00`:null}));
export const tasks = [...PLAN.flatMap(buildProjectTasks),...scheduledTasks];

/* API mode: the sample tasks are replaced by the workspace's real tasks (see services/api/live-time-data.js). */
if ((await import('../../api/client.js')).isApiMode()) {
    const live = await (await import('../api/live-time-data.js')).hydrate().catch(() => null);

    if (live) tasks.splice(0, tasks.length, ...(await import('../api/live-time-data.js')).toReportTasks(live));
}

export const getTasks = () => tasks.map(task=>({...task,assigneeIds:task.assigneeIds??[]}));
export const listTasks = projectId => getTasks().filter(task => task.projectId === projectId);
export const getTask = id => getTasks().find(task => task.id === id);
