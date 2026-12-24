import { toDateKey, WORKSPACE_TIMEZONE, zonedTimeToDate } from './date-utils.js';

const DEMO_TODAY = '2026-11-12';


export function getToday() {
    return DEMO_TODAY;
}


export function format(dateKey, options = {}) {
    const date = new Date(`${dateKey}T12:00:00Z`);

    /* Live data can leave a date empty (for example dependency links have no creation date): show a dash, never throw. */
    if (!dateKey || Number.isNaN(date.getTime())) {
        return '—';
    }

    return new Intl.DateTimeFormat('en-US', {
        ...options,
        timeZone: 'UTC'
    }).format(date);
}


export function formatDate(dateKey) {
    return format(dateKey, { month: 'short', day: 'numeric', year: 'numeric' });
}


export function formatDisplayDate(dateKey) {
    return formatDate(dateKey);
}


export function formatMinutesAsHours(minutes) {
    if (!Number.isFinite(minutes)) {
        return 'Not available';
    }

    return `${(minutes / 60).toFixed(1)} h`;
}


export function isValidISODate(dateKey) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        return false;
    }

    const date = new Date(`${dateKey}T00:00:00Z`);

    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === dateKey;
}


export function compareISODates(first, second) {
    return first.localeCompare(second);
}


export function getTodayKey() {
    return DEMO_TODAY;
}


export function getDateKey(value) {
    return toDateKey(value, WORKSPACE_TIMEZONE);
}


export function shiftDateKey(dateKey, days) {
    const date = new Date(`${dateKey}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}


export function getWeekStartKey(dateKey, weekStartDay = 'monday') {
    const dayIndex = typeof weekStartDay === 'number'
        ? weekStartDay
        : ({ sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 }[String(weekStartDay).toLowerCase()] ?? 1);
    const weekday = new Date(`${dateKey}T12:00:00Z`).getUTCDay();

    return shiftDateKey(dateKey, -((weekday - dayIndex + 7) % 7));
}


export function getWeekDayKeys(weekStartKey) {
    return Array.from({ length: 7 }, (_, index) => shiftDateKey(weekStartKey, index));
}


export function getTimeInputValue(value) {
    const date = new Date(value);
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: WORKSPACE_TIMEZONE,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(date);
    const hour = parts.find((part) => part.type === 'hour')?.value ?? '00';
    const minute = parts.find((part) => part.type === 'minute')?.value ?? '00';

    return `${hour}:${minute}`;
}


export function formatTimeRange(startAt, endAt) {
    return `${formatTime(startAt)} – ${formatTime(endAt)}`;
}


export function formatTime(value) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: WORKSPACE_TIMEZONE,
        hour: 'numeric',
        minute: '2-digit'
    }).formatToParts(new Date(value));
    const hour = parts.find((part) => part.type === 'hour')?.value ?? '';
    const minute = parts.find((part) => part.type === 'minute')?.value ?? '00';
    const period = parts.find((part) => part.type === 'dayPeriod')?.value ?? '';

    return `${hour}:${minute} ${period}`;
}


export function formatDuration(seconds) {
    const safeSeconds = Math.max(0, Math.floor(seconds || 0));
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const remainingSeconds = safeSeconds % 60;

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}


export function formatDurationShort(seconds) {
    const totalMinutes = Math.floor(Math.max(0, seconds || 0) / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours && minutes) return `${hours}h ${minutes}m`;
    if (hours) return `${hours}h`;

    return `${minutes}m`;
}


export function formatDateKeyShort(dateKey) {
    return format(dateKey, { month: 'short', day: 'numeric' });
}


export function formatDateKeyLong(dateKey) {
    return format(dateKey, { month: 'short', day: 'numeric', year: 'numeric' });
}


export function formatMonthDay(dateKey) {
    return formatDateKeyShort(dateKey);
}


export function formatWeekdayShort(dateKey) {
    return format(dateKey, { weekday: 'short' });
}


export function formatWeekRange(weekStartKey) {
    const weekEndKey = shiftDateKey(weekStartKey, 6);

    return `${formatDateKeyShort(weekStartKey)} – ${format(weekEndKey, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}


export function padTwo(value) {
    return String(value).padStart(2, '0');
}


export function zonedDateTimeToIso(dateKey, timeText) {
    return zonedTimeToDate(dateKey, timeText, WORKSPACE_TIMEZONE).toISOString();
}


export function escapeCsvValue(value) {
    const text = String(value ?? '');

    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
