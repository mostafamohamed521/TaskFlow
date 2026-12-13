/*
 * CSV export for the Time Entries page.
 *
 * The file only contains the entries passed in (the currently filtered
 * entries) and is named as demo data. Nothing is sent over the network.
 */

import {
    formatDuration,
    getDateKey,
    getTimeInputValue
} from '../dates/ahd-date-utils.js';

const CSV_COLUMNS = [
    'Date',
    'Task',
    'Project',
    'Member',
    'Start',
    'End',
    'Duration (hh:mm:ss)',
    'Duration (seconds)',
    'Billable',
    'Note'
];


export function escapeCsvValue(value) {
    let text = String(value === null || value === undefined ? '' : value);

    // Prevent spreadsheet apps from running text that looks like a formula.
    if (/^[=+\-@\t\r]/.test(text)) {
        text = `'${text}`;
    }

    if (/[",\n\r]/.test(text)) {
        text = `"${text.replace(/"/g, '""')}"`;
    }

    return text;
}


function buildCsvRow(entry, describeEntry) {
    const details = describeEntry(entry);

    return [
        getDateKey(entry.startedAt),
        details.taskTitle,
        details.projectName,
        details.memberName,
        getTimeInputValue(entry.startedAt),
        getTimeInputValue(entry.endedAt),
        formatDuration(entry.durationSeconds),
        entry.durationSeconds,
        entry.isBillable ? 'Yes' : 'No',
        entry.note
    ].map(escapeCsvValue).join(',');
}


export function buildEntriesCsv(entries, describeEntry) {
    const sortedEntries = [...entries].sort((first, second) => {
        return Date.parse(first.startedAt) - Date.parse(second.startedAt);
    });
    const rows = sortedEntries.map((entry) => buildCsvRow(entry, describeEntry));

    return [CSV_COLUMNS.join(','), ...rows].join('\r\n');
}


export function buildCsvFileName(todayKey) {
    return `taskflow-demo-time-entries-${todayKey}.csv`;
}


export function downloadTextFile(text, fileName, mimeType = 'text/csv;charset=utf-8') {
    const blob = new Blob(['﻿', text], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
