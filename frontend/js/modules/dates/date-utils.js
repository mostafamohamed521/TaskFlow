// Workspace dates are "YYYY-MM-DD" keys in Africa/Cairo (UTC+02:00 in November).
// Timestamps carry the explicit +02:00 offset, so the first 10 characters are the local day.
export const WORKSPACE_TIMEZONE = 'Africa/Cairo';

export function toDateKey(isoTimestamp) {
    return isoTimestamp.slice(0, 10);
}

export function addDays(dateKey, days) {
    const date = new Date(`${dateKey}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}

export function listDateKeys(startKey, endKey) {
    const keys = [];

    for (let key = startKey; key <= endKey; key = addDays(key, 1)) {
        keys.push(key);
    }

    return keys;
}

function formatWith(dateKey, options) {
    const date = new Date(`${dateKey}T00:00:00Z`);

    return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(date);
}

export function formatShortDate(dateKey) {
    return formatWith(dateKey, { month: 'short', day: 'numeric' });
}

export function formatWeekday(dateKey) {
    return formatWith(dateKey, { weekday: 'short' });
}

export function formatRange(startKey, endKey) {
    return `${formatShortDate(startKey)}, ${startKey.slice(0, 4)} \u2013 ${formatShortDate(endKey)}, ${endKey.slice(0, 4)}`;
}

export function formatHours(seconds) {
    const hours = seconds / 3600;

    return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}
