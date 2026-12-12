/*
 * Demo repository for tasks, members and time entries.
 *
 * IMPORTANT: this is mock data stored in this browser only (localStorage,
 * with an in-memory fallback). It is not synced across devices and there is
 * no backend or real authorization behind it. Role checks below only drive
 * what the demo UI offers; real enforcement requires a backend.
 *
 * TASK_OPTIONS and DEMO_MEMBERS are fallback lists. When Ahmed's projects
 * service and Alaa's tasks service are available, resolve titles from those
 * shared services by ID instead.
 */

import { zonedDateTimeToIso } from '../modules/dates/ahd-date-utils.js';

import { getTimeContext } from '../modules/time-tracking/time-context.js';
import { getMembers, getProjects, getTasks } from '../services/mock/mock-planning-seed.js';
import * as sharedEntries from '../services/mock/mock-time-entries-service.js';

const context = getTimeContext();
const workspaceProjects = context ? getProjects(context.workspaceId) : [];
const workspaceTasks = context ? getTasks(context.workspaceId) : [];
const workspaceMembers = context ? getMembers(context.workspaceId) : [];
const TIME_ENTRIES_KEY = 'taskflow.demo.timeEntries';
const ACTIVE_TIMER_KEY = 'taskflow.demo.activeTimer';
const PREFERENCES_KEY = 'taskflow.demo.preferences';

export const DEMO_USER_ID = context?.memberId ?? 'user-ahd-ammar';

/* Change role to "member" to test creator-only edit/delete in the demo. */
export const DEMO_CURRENT_USER = {
    id: DEMO_USER_ID,
    name: context?.name ?? 'Ahd Ammar',
    role: context ? (context.canViewTeam ? 'manager' : 'member') : 'admin'
};

export const DEMO_MEMBERS = context ? [...workspaceMembers.filter(member=>context.canViewTeam||member.id===context.memberId), ...(workspaceMembers.some(member=>member.id===context.memberId)?[]:[DEMO_CURRENT_USER])] : [
    { id: DEMO_USER_ID, name: 'Ahd Ammar' },
    { id: 'user-alaa', name: 'Alaa' },
    { id: 'user-ahmed', name: 'Ahmed' }
];

export const TASK_OPTIONS = context ? workspaceTasks.map(task=>({taskId:task.id,projectId:task.projectId,projectName:workspaceProjects.find(project=>project.id===task.projectId)?.name??"",taskTitle:task.title})) : [
    {
        taskId: 'task-ui-development',
        projectId: 'project-website-redesign',
        projectName: 'Website Redesign',
        taskTitle: 'UI Development'
    },
    {
        taskId: 'task-wireframes',
        projectId: 'project-website-redesign',
        projectName: 'Website Redesign',
        taskTitle: 'Wireframes'
    },
    {
        taskId: 'task-design-updates',
        projectId: 'project-website-redesign',
        projectName: 'Website Redesign',
        taskTitle: 'Design Updates'
    },
    {
        taskId: 'task-api-integration',
        projectId: 'project-mobile-app',
        projectName: 'Mobile App',
        taskTitle: 'API Integration'
    },
    {
        taskId: 'task-mobile-qa',
        projectId: 'project-mobile-app',
        projectName: 'Mobile App',
        taskTitle: 'QA Testing'
    },
    {
        taskId: 'task-bug-fixes',
        projectId: 'project-taskflow-website',
        projectName: 'TaskFlow Website',
        taskTitle: 'Bug Fixes'
    },
    {
        taskId: 'task-brand-palette',
        projectId: 'project-brand-guidelines',
        projectName: 'Brand Guidelines',
        taskTitle: 'Color Palette Review'
    }
];

const memoryStore = {};


function readJson(key, fallbackValue) {
    try {
        const rawValue = globalThis.localStorage.getItem(key);

        return rawValue ? JSON.parse(rawValue) : fallbackValue;
    } catch (error) {
        return key in memoryStore ? memoryStore[key] : fallbackValue;
    }
}


function writeJson(key, value) {
    memoryStore[key] = value;

    try {
        globalThis.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        // Storage can be blocked (private mode). The in-memory copy is used instead.
    }
}


function removeKey(key) {
    delete memoryStore[key];

    try {
        globalThis.localStorage.removeItem(key);
    } catch (error) {
        // Nothing else to clean up.
    }
}


function isValidTimer(timer) {
    return Boolean(timer)
        && typeof timer === 'object'
        && Array.isArray(timer.intervals)
        && typeof timer.status === 'string'
        && typeof timer.startedAt === 'string';
}


/*
 * Seed entries for the demo week Monday 2026-11-23 to Sunday 2026-11-29.
 * Times are entered as workspace time (Africa/Cairo) and stored as UTC.
 * Every row below is one task; minutesByDay lists Monday to Sunday.
 */
const SEED_WEEK_DAYS = [
    '2026-11-09',
    '2026-11-10',
    '2026-11-11',
    '2026-11-12',
    '2026-11-13',
    '2026-11-14',
    '2026-11-15'
];

const SEED_ROWS = [
    {
        taskId: 'task-ui-development',
        startTime: '09:00',
        isBillable: true,
        note: 'Built the timer page layout',
        minutesByDay: [150, 180, 150, 180, 150, 120, 90]
    },
    {
        taskId: 'task-api-integration',
        startTime: '13:00',
        isBillable: false,
        note: '',
        minutesByDay: [60, 60, 0, 120, 60, 60, 120]
    },
    {
        taskId: 'task-bug-fixes',
        startTime: '15:00',
        isBillable: true,
        note: 'Fixed navigation focus bug',
        minutesByDay: [0, 0, 60, 0, 60, 0, 0]
    }
];


function createSeedEntries() {
    const entries = [];

    SEED_ROWS.forEach((row, rowIndex) => {
        const task = getTaskOptionById(row.taskId);

        row.minutesByDay.forEach((minutes, dayIndex) => {
            if (minutes === 0) {
                return;
            }

            const startedAt = zonedDateTimeToIso(SEED_WEEK_DAYS[dayIndex], row.startTime);
            const endedAt = new Date(Date.parse(startedAt) + minutes * 60000).toISOString();

            entries.push({
                id: `entry-seed-${rowIndex + 1}-${dayIndex + 1}`,
                userId: DEMO_USER_ID,
                taskId: task.taskId,
                projectId: task.projectId,
                startedAt,
                endedAt,
                durationSeconds: minutes * 60,
                note: row.note,
                isBillable: row.isBillable,
                source: 'seed'
            });
        });
    });

    return entries;
}


/* ---------- Lookups ---------- */

export function getTaskOptionById(taskId) {
    return TASK_OPTIONS.find((task) => task.taskId === taskId) || null;
}


export function formatTaskLabel(task) {
    return `${task.projectName} – ${task.taskTitle}`;
}


export function getProjectOptions() {
    const projects = new Map();

    TASK_OPTIONS.forEach((task) => {
        projects.set(task.projectId, task.projectName);
    });

    return Array.from(projects, ([projectId, projectName]) => ({ projectId, projectName }))
        .sort((first, second) => first.projectName.localeCompare(second.projectName));
}


export function getTaskOptionsForProject(projectId) {
    return TASK_OPTIONS.filter((task) => task.projectId === projectId);
}


export function getMemberById(memberId) {
    return DEMO_MEMBERS.find((member) => member.id === memberId) || null;
}


export function describeTimeEntry(entry) {
    const task = getTaskOptionById(entry.taskId);
    const member = getMemberById(entry.userId);

    return {
        taskTitle: task ? task.taskTitle : (entry.taskId ? (entry.taskTitle || 'Unknown task') : (entry.projectName ? 'No task' : 'Unknown task')),
        projectName: task ? task.projectName : (entry.projectName || 'Unknown project'),
        memberName: member ? member.name : (entry.memberName || 'Unknown member')
    };
}


/* ---------- Demo permissions (UI only) ---------- */

function hasElevatedRole(user) {
    return user.role === 'admin' || user.role === 'manager';
}


export function canViewEntry(entry, user = DEMO_CURRENT_USER) {
    return hasElevatedRole(user) || entry.userId === user.id;
}


export function canModifyEntry(entry, user = DEMO_CURRENT_USER) {
    return hasElevatedRole(user) || entry.userId === user.id;
}


export function canFilterByMember(user = DEMO_CURRENT_USER) {
    return hasElevatedRole(user);
}


/* ---------- Time entries ---------- */

export function loadTimeEntries() {
    if (context) {
        if (!context.workspaceId) return [];
        return sharedEntries.listTimeEntries({workspaceId:context.workspaceId,memberId:context.canViewTeam?undefined:context.memberId})
            .map(entry=>({...entry,userId:entry.memberId,source:entry.source??'manual'}));
    }
    const storedEntries = readJson(TIME_ENTRIES_KEY, null);

    return Array.isArray(storedEntries) ? storedEntries : createSeedEntries();
}


export function getTimeEntryById(entryId) {
    return loadTimeEntries().find((entry) => entry.id === entryId) || null;
}


export function saveTimeEntry(entry) {
    if (context) return sharedEntries.addTimeEntry({...entry,workspaceId:context.workspaceId,memberId:context.memberId});
    const entries = loadTimeEntries();

    entries.push(entry);
    writeJson(TIME_ENTRIES_KEY, entries);
}


export function updateTimeEntry(entryId, changes) {
    if (context) {
        const entry=getTimeEntryById(entryId);
        if (!entry || !canModifyEntry(entry)) return null;
        const result=sharedEntries.updateTimeEntry(context.workspaceId,entryId,changes);
        return result.ok?{...result.entry,userId:result.entry.memberId}:null;
    }
    const entries = loadTimeEntries();
    const index = entries.findIndex((entry) => entry.id === entryId);

    if (index === -1) {
        return null;
    }

    entries[index] = { ...entries[index], ...changes };
    writeJson(TIME_ENTRIES_KEY, entries);

    return entries[index];
}


export function deleteTimeEntry(entryId) {
    if (context) {
        const entry=getTimeEntryById(entryId);
        return Boolean(entry&&canModifyEntry(entry)&&sharedEntries.deleteTimeEntry(context.workspaceId,entryId).ok);
    }
    const entries = loadTimeEntries();
    const remainingEntries = entries.filter((entry) => entry.id !== entryId);

    if (remainingEntries.length === entries.length) {
        return false;
    }

    writeJson(TIME_ENTRIES_KEY, remainingEntries);

    return true;
}


export function resetDemoTimeEntries() {
    removeKey(TIME_ENTRIES_KEY);
}


/* ---------- Preferences ---------- */

/*
 * Week start preference. This demo reads { weekStart: "monday" | "sunday" | "saturday" }
 * from its own storage key. Replace the body with Mostafa's settings state when
 * the Settings page exposes the real preference.
 */
export function getWeekStartDay() {
    const preferences = readJson(PREFERENCES_KEY, null);
    const weekStartByName = { sunday: 0, monday: 1, saturday: 6 };
    const name = context?.preferences?.weekStart ?? preferences?.weekStart;

    return name in weekStartByName ? weekStartByName[name] : 1;
}


/* ---------- Active timer record ---------- */

export function loadActiveTimer() {
    const timer = readJson(ACTIVE_TIMER_KEY, null);

    if (!isValidTimer(timer)) {
        return null;
    }

    return timer;
}


export function saveActiveTimer(timer) {
    writeJson(ACTIVE_TIMER_KEY, timer);
}


export function clearActiveTimer() {
    removeKey(ACTIVE_TIMER_KEY);
}
