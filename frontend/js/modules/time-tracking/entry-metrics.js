/*
 * Pure calculations for the Time Entries page: date ranges, filtering,
 * sorting, daily grouping and totals. Nothing here touches the DOM or storage.
 *
 * Totals come only from recorded entries (durationSeconds). No payroll or
 * invoice amounts are calculated.
 */

import {
    getDateKey,
    getWeekStartKey,
    padTwo,
    shiftDateKey
} from '../dates/ahd-date-utils.js';


export function resolveDateRange(rangeId, todayKey, weekStartDay = 1) {
    const [year, month] = todayKey.split('-').map(Number);

    const resolvers = {
        all: () => ({ from: '', to: '' }),
        today: () => ({ from: todayKey, to: todayKey }),
        'this-week': () => {
            const weekStart = getWeekStartKey(todayKey, weekStartDay);

            return { from: weekStart, to: shiftDateKey(weekStart, 6) };
        },
        'last-week': () => {
            const weekStart = shiftDateKey(getWeekStartKey(todayKey, weekStartDay), -7);

            return { from: weekStart, to: shiftDateKey(weekStart, 6) };
        },
        'this-month': () => ({
            from: `${year}-${padTwo(month)}-01`,
            to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
        }),
        'last-30-days': () => ({
            from: shiftDateKey(todayKey, -29),
            to: todayKey
        })
    };
    const resolver = resolvers[rangeId];

    return resolver ? resolver() : { from: '', to: '' };
}


export function calculateTotals(entries) {
    return entries.reduce((totals, entry) => {
        return {
            totalSeconds: totals.totalSeconds + entry.durationSeconds,
            billableSeconds: totals.billableSeconds + (entry.isBillable ? entry.durationSeconds : 0)
        };
    }, { totalSeconds: 0, billableSeconds: 0 });
}


function matchesDateRange(entry, filters) {
    const dateKey = getDateKey(entry.startedAt);

    if (filters.from && dateKey < filters.from) {
        return false;
    }

    if (filters.to && dateKey > filters.to) {
        return false;
    }

    return true;
}


function matchesBillable(entry, billableFilter) {
    if (billableFilter === 'yes') {
        return entry.isBillable;
    }

    if (billableFilter === 'no') {
        return !entry.isBillable;
    }

    return true;
}


function matchesSearch(entry, searchText, describeEntry) {
    if (!searchText) {
        return true;
    }

    const details = describeEntry(entry);
    const haystack = [details.taskTitle, details.projectName, details.memberName, entry.note]
        .join(' ')
        .toLowerCase();

    return haystack.includes(searchText.trim().toLowerCase());
}


export function filterEntries(entries, filters, describeEntry) {
    return entries.filter((entry) => {
        return matchesDateRange(entry, filters)
            && (!filters.projectId || entry.projectId === filters.projectId)
            && (!filters.taskId || entry.taskId === filters.taskId)
            && (!filters.memberId || entry.userId === filters.memberId)
            && matchesBillable(entry, filters.billable)
            && matchesSearch(entry, filters.search, describeEntry);
    });
}


function createRowComparators(describeEntry) {
    return {
        task: (first, second) => describeEntry(first).taskTitle.localeCompare(describeEntry(second).taskTitle),
        project: (first, second) => describeEntry(first).projectName.localeCompare(describeEntry(second).projectName),
        duration: (first, second) => first.durationSeconds - second.durationSeconds,
        billable: (first, second) => Number(first.isBillable) - Number(second.isBillable),
        start: (first, second) => Date.parse(first.startedAt) - Date.parse(second.startedAt)
    };
}


function sortRowsWithinDay(rows, sort, describeEntry) {
    const comparators = createRowComparators(describeEntry);
    const comparator = comparators[sort.key] || comparators.start;
    const multiplier = comparators[sort.key] && sort.direction === 'desc' ? -1 : 1;

    return [...rows].sort((first, second) => comparator(first, second) * multiplier);
}


export function groupEntriesByDay(entries, sort, describeEntry) {
    const rowsByDay = new Map();

    entries.forEach((entry) => {
        const dateKey = getDateKey(entry.startedAt);

        if (!rowsByDay.has(dateKey)) {
            rowsByDay.set(dateKey, []);
        }

        rowsByDay.get(dateKey).push(entry);
    });

    const dayMultiplier = sort.key === 'date' && sort.direction === 'asc' ? 1 : -1;

    return Array.from(rowsByDay.entries())
        .sort(([firstKey], [secondKey]) => firstKey.localeCompare(secondKey) * dayMultiplier)
        .map(([dateKey, rows]) => {
            const sortedRows = sortRowsWithinDay(rows, sort, describeEntry);

            return {
                dateKey,
                entries: sortedRows,
                ...calculateTotals(sortedRows)
            };
        });
}
