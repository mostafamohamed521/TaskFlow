/*
 * CSV export for the Timesheets page.
 *
 * The file contains exactly the rows and totals shown on screen (the selected
 * week, member and project filters). It is named as demo data and nothing is
 * sent over the network.
 */

import { escapeCsvValue } from './entries-csv.js';
import { padTwo } from '../dates/ahd-date-utils.js';


export function formatMinutesForCsv(totalMinutes) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    return `${hours}:${padTwo(minutes)}`;
}


function buildLine(values) {
    return values.map(escapeCsvValue).join(',');
}


function buildTaskLine(project, task) {
    return buildLine([
        project.name,
        task.title,
        ...task.dayMinutes.map(formatMinutesForCsv),
        formatMinutesForCsv(task.totalMinutes),
        formatMinutesForCsv(task.billableMinutes),
        formatMinutesForCsv(task.totalMinutes - task.billableMinutes)
    ]);
}


export function buildTimesheetCsv(sheet) {
    const header = buildLine([
        'Project',
        'Task',
        ...sheet.dayKeys,
        'Total (h:mm)',
        'Billable (h:mm)',
        'Non-billable (h:mm)'
    ]);
    const taskLines = [];

    sheet.projects.forEach((project) => {
        project.tasks.forEach((task) => taskLines.push(buildTaskLine(project, task)));
    });

    const totalLine = buildLine([
        'Total',
        '',
        ...sheet.dayMinutes.map(formatMinutesForCsv),
        formatMinutesForCsv(sheet.totalMinutes),
        formatMinutesForCsv(sheet.billableMinutes),
        formatMinutesForCsv(sheet.nonBillableMinutes)
    ]);

    return [header, ...taskLines, totalLine].join('\r\n');
}


export function buildTimesheetFileName(weekStartKey) {
    return `taskflow-demo-timesheet-${weekStartKey}.csv`;
}
