// Workspace date keys use Africa/Cairo; timestamps are converted with that date's timezone offset.
export const WORKSPACE_TIMEZONE = 'Africa/Cairo';
export const DEMO_TODAY = '2026-11-29';

export function padTwo(value) {
    return String(value).padStart(2, '0');
}

export function toDateKey(isoTimestamp) {
    return isoTimestamp.slice(0, 10);
}

export const getDateKey = toDateKey;

export function addDays(dateKey, days) {
    const date = new Date(`${dateKey}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}

export const shiftDateKey = addDays;

export function listDateKeys(startKey, endKey) {
    const keys = [];

    for (let key = startKey; key <= endKey; key = addDays(key, 1)) {
        keys.push(key);
    }

    return keys;
}

export function getWeekDayKeys(weekStartKey) {
    return Array.from({ length: 7 }, (_, index) => addDays(weekStartKey, index));
}

export function getWeekStartKey(dateKey, weekStartsOn = 1) {
    const weekday = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
    const offset = (weekday - weekStartsOn + 7) % 7;

    return addDays(dateKey, -offset);
}

export function getTodayKey() {
    return DEMO_TODAY;
}

export function getToday() {
    return getTodayKey();
}

function formatWith(dateKey, options) {
    const date = new Date(`${dateKey}T00:00:00Z`);

    return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(date);
}

export function format(dateKey, options = { month: 'short', day: 'numeric' }) {
    return formatWith(dateKey, options);
}

export function formatShortDate(dateKey) {
    return formatWith(dateKey, { month: 'short', day: 'numeric' });
}

export function formatDate(dateKey) {
    return formatWith(dateKey, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDisplayDate(dateKey) {
    return formatDate(dateKey);
}

export function formatDateKeyShort(dateKey) {
    return formatShortDate(dateKey);
}

export function formatMonthDay(dateKey) {
    return formatShortDate(dateKey);
}

export function formatDateKeyLong(dateKey) {
    return formatWith(dateKey, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function formatWeekday(dateKey) {
    return formatWith(dateKey, { weekday: 'short' });
}

export const formatWeekdayShort = formatWeekday;

export function formatRange(startKey, endKey) {
    if (typeof startKey === 'object') {
        const range = startKey;

        startKey = range.start ?? range.from;
        endKey = range.end ?? range.to;
    }

    return `${formatShortDate(startKey)}, ${startKey.slice(0, 4)} \u2013 ${formatShortDate(endKey)}, ${endKey.slice(0, 4)}`;
}

export function formatWeekRange(weekStartKey) {
    const weekEndKey = addDays(weekStartKey, 6);

    return `${formatShortDate(weekStartKey)} \u2013 ${formatShortDate(weekEndKey)}, ${weekEndKey.slice(0, 4)}`;
}

export function formatHours(seconds) {
    const hours = seconds / 3600;

    return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}

export function formatMinutesAsHours(minutes) {
    const hours = minutes / 60;

    return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}

export function formatDuration(seconds) {
    const totalSeconds = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const remainingSeconds = totalSeconds % 60;

    return [hours, minutes, remainingSeconds].map((part) => String(part).padStart(2, '0')).join(':');
}

export function formatDurationShort(seconds) {
    const totalMinutes = Math.floor(seconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours === 0) {
        return `${minutes} min`;
    }

    return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

function getWorkspaceOffset(dateKey, time) {
    const [year, month, day] = dateKey.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    const approximateUtc = new Date(Date.UTC(year, month - 1, day, hour, minute));
    const timeZoneName = new Intl.DateTimeFormat('en', {
        timeZone: WORKSPACE_TIMEZONE,
        timeZoneName: 'shortOffset'
    }).formatToParts(approximateUtc).find((part) => part.type === 'timeZoneName')?.value;
    const offset = timeZoneName?.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);

    if (!offset) {
        throw new Error(`Could not determine the ${WORKSPACE_TIMEZONE} offset.`);
    }

    const minutes = Number(offset[2]) * 60 + Number(offset[3] || 0);

    return offset[1] === '-' ? -minutes : minutes;
}

export function zonedDateTimeToIso(dateKey, time) {
    const [year, month, day] = dateKey.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    const offsetMinutes = getWorkspaceOffset(dateKey, time);

    return new Date(Date.UTC(year, month - 1, day, hour, minute) - offsetMinutes * 60000).toISOString();
}

function formatWorkspaceTime(isoTimestamp, options) {
    return new Intl.DateTimeFormat('en-US', {
        ...options,
        timeZone: WORKSPACE_TIMEZONE
    }).format(new Date(isoTimestamp));
}

function formatTimeValue(isoTimestamp, options) {
    const hasOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoTimestamp);

    if (!hasOffset) {
        return new Intl.DateTimeFormat('en-US', {
            ...options,
            timeZone: 'UTC'
        }).format(new Date(`${isoTimestamp}Z`));
    }

    return formatWorkspaceTime(isoTimestamp, options);
}

export function formatClockTime(isoTimestamp) {
    return formatTimeValue(isoTimestamp, { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatTime(isoTimestamp) {
    return formatTimeValue(isoTimestamp, { hour: 'numeric', minute: '2-digit' });
}

export function formatTimeRange(startTimestamp, endTimestamp) {
    return `${formatTime(startTimestamp)} \u2013 ${formatTime(endTimestamp)}`;
}

export function getTimeInputValue(isoTimestamp) {
    return formatWorkspaceTime(isoTimestamp, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

export function compareISODates(firstDate, secondDate) {
    return firstDate.localeCompare(secondDate);
}

export function getWeekRange(dateKey, offsetInWeeks = 0, weekStartsOn = 1) {
    const start = addDays(getWeekStartKey(dateKey, weekStartsOn), offsetInWeeks * 7);

    return { start, end: addDays(start, 6) };
}

export function addMonths(dateKey, months) {
    const date = new Date(`${dateKey.slice(0, 7)}-01T00:00:00Z`);

    date.setUTCMonth(date.getUTCMonth() + months);

    return date.toISOString().slice(0, 7) + dateKey.slice(7);
}

export function startOfWeek(dateKey, weekStartsOn = 0) {
    return getWeekStartKey(dateKey, weekStartsOn);
}

export function getRange({ start, count }) {
    return Array.from({ length: count }, (_, index) => addDays(start, index));
}

export function getMonthGridDates(dateKey) {
    const firstDay = `${dateKey.slice(0, 7)}-01`;
    const gridStart = getWeekStartKey(firstDay, 0);

    return getRange({ start: gridStart, count: 42 });
}

export function parseKey(dateKey) {
    const [year, month, day] = dateKey.split('-').map(Number);

    return new Date(Date.UTC(year, month - 1, day));
}

export function resolveTimeZone() {
    return WORKSPACE_TIMEZONE;
}

export function todayKey() {
    return getTodayKey();
}

export function zonedTimeToDate(dateKey, time) {
    return new Date(zonedDateTimeToIso(dateKey, time));
}
