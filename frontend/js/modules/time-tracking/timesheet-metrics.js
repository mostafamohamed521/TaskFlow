/*
 * Pure calculations for the Timesheets page.
 *
 * A timesheet is always derived from the time entries it is given. Nothing is
 * stored. Every entry is counted as whole minutes (seconds are dropped), and
 * every subtotal is a sum of those same integers, so cells, row totals, day
 * totals and the weekly total can never disagree.
 *
 * No payroll or invoice amounts are calculated.
 */

import { getDateKey, getWeekDayKeys } from '../dates/ahd-date-utils.js';

const DAYS_IN_WEEK = 7;


function createEmptyDays() {
    return new Array(DAYS_IN_WEEK).fill(0);
}


function sumDays(first, second) {
    return first.map((minutes, index) => minutes + second[index]);
}


function sumList(values) {
    return values.reduce((total, value) => total + value, 0);
}


/* Largest total first, then alphabetical, so the order is stable and predictable. */
function compareByTotalThenName(first, second) {
    if (first.totalMinutes !== second.totalMinutes) {
        return second.totalMinutes - first.totalMinutes;
    }

    return (first.title || first.name).localeCompare(second.title || second.name);
}


function createTaskRow(entry, details) {
    return {
        taskId: entry.taskId,
        title: details.taskTitle,
        dayMinutes: createEmptyDays(),
        nonBillableDayMinutes: createEmptyDays(),
        totalMinutes: 0,
        billableMinutes: 0,
        entries: []
    };
}


function addEntryToTask(taskRow, entry, dayIndex) {
    const minutes = Math.floor(entry.durationSeconds / 60);

    taskRow.dayMinutes[dayIndex] += minutes;
    taskRow.totalMinutes += minutes;
    taskRow.entries.push(entry);

    if (entry.isBillable) {
        taskRow.billableMinutes += minutes;
    } else {
        taskRow.nonBillableDayMinutes[dayIndex] += minutes;
    }
}


function finalizeProject(project) {
    const tasks = Array.from(project.tasks.values()).sort(compareByTotalThenName);

    tasks.forEach((task) => {
        task.entries.sort((first, second) => Date.parse(first.startedAt) - Date.parse(second.startedAt));
    });

    return {
        projectId: project.projectId,
        name: project.name,
        tasks,
        dayMinutes: tasks.reduce((days, task) => sumDays(days, task.dayMinutes), createEmptyDays()),
        totalMinutes: sumList(tasks.map((task) => task.totalMinutes)),
        billableMinutes: sumList(tasks.map((task) => task.billableMinutes))
    };
}


export function getCellKind(taskRow, dayIndex) {
    const minutes = taskRow.dayMinutes[dayIndex];
    const nonBillableMinutes = taskRow.nonBillableDayMinutes[dayIndex];

    if (minutes === 0) {
        return 'empty';
    }

    if (nonBillableMinutes === 0) {
        return 'billable';
    }

    return nonBillableMinutes === minutes ? 'non-billable' : 'mixed';
}


export function buildTimesheet(entries, weekStartKey, describeEntry) {
    const dayKeys = getWeekDayKeys(weekStartKey);
    const dayIndexByKey = new Map(dayKeys.map((dayKey, index) => [dayKey, index]));
    const projectsById = new Map();
    let entryCount = 0;

    entries.forEach((entry) => {
        const dayIndex = dayIndexByKey.get(getDateKey(entry.startedAt));

        if (dayIndex === undefined) {
            return;
        }

        const details = describeEntry(entry);

        if (!projectsById.has(entry.projectId)) {
            projectsById.set(entry.projectId, {
                projectId: entry.projectId,
                name: details.projectName,
                tasks: new Map()
            });
        }

        const project = projectsById.get(entry.projectId);

        if (!project.tasks.has(entry.taskId)) {
            project.tasks.set(entry.taskId, createTaskRow(entry, details));
        }

        addEntryToTask(project.tasks.get(entry.taskId), entry, dayIndex);
        entryCount += 1;
    });

    const projects = Array.from(projectsById.values())
        .map(finalizeProject)
        .sort(compareByTotalThenName);
    const dayMinutes = projects.reduce((days, project) => sumDays(days, project.dayMinutes), createEmptyDays());
    const totalMinutes = sumList(projects.map((project) => project.totalMinutes));
    const billableMinutes = sumList(projects.map((project) => project.billableMinutes));

    return {
        weekStartKey,
        dayKeys,
        projects,
        dayMinutes,
        totalMinutes,
        billableMinutes,
        nonBillableMinutes: totalMinutes - billableMinutes,
        daysWithEntries: dayMinutes.filter((minutes) => minutes > 0).length,
        entryCount
    };
}
