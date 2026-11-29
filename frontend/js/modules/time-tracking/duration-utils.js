/* ========================================
   DURATION UTILITIES
   The only place that converts durations.
   Every duration in the app is an integer number of
   seconds; timesheets, reports, entries and exports
   format it through these helpers so totals agree.
======================================== */

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;


function pad(value) {
    return String(value).padStart(2, "0");
}


/** Returns a non-negative integer number of seconds (invalid input becomes 0). */
export function toWholeSeconds(value) {
    const number = Number(value);

    return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}


/** Whole seconds between two ISO timestamps (0 when either is invalid or the range is negative). */
export function secondsBetween(startedAt, endedAt) {
    const start = Date.parse(startedAt);
    const end = Date.parse(endedAt);

    if (Number.isNaN(start) || Number.isNaN(end)) {
        return 0;
    }

    return toWholeSeconds((end - start) / 1000);
}


/** Adds up durations. Sum the seconds first, then format once. */
export function sumSeconds(items, getSeconds = (item) => item.durationSeconds) {
    return items.reduce((total, item) => total + toWholeSeconds(getSeconds(item)), 0);
}


/** "HH:MM" (minutes are truncated, never rounded up). */
export function formatHoursMinutes(seconds) {
    const total = toWholeSeconds(seconds);
    const hours = Math.floor(total / SECONDS_PER_HOUR);
    const minutes = Math.floor((total % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);

    return `${pad(hours)}:${pad(minutes)}`;
}


/** "2h 30m", the style used in the designs. Minutes are truncated. */
export function formatHoursAndMinutes(seconds) {
    const total = toWholeSeconds(seconds);
    const hours = Math.floor(total / SECONDS_PER_HOUR);
    const minutes = Math.floor((total % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);

    return `${hours}h ${pad(minutes)}m`;
}


/** "HH:MM:SS" for the running timer display. */
export function formatClock(seconds) {
    const total = toWholeSeconds(seconds);
    const hours = Math.floor(total / SECONDS_PER_HOUR);
    const minutes = Math.floor((total % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);

    return `${pad(hours)}:${pad(minutes)}:${pad(total % SECONDS_PER_MINUTE)}`;
}


/** Decimal hours as a number, e.g. 5400 -> 1.5 */
export function toDecimalHours(seconds, digits = 2) {
    return Number((toWholeSeconds(seconds) / SECONDS_PER_HOUR).toFixed(digits));
}


/** Decimal hours as a fixed-width string, e.g. 10800 -> "3.00" */
export function formatDecimalHours(seconds, digits = 2) {
    return (toWholeSeconds(seconds) / SECONDS_PER_HOUR).toFixed(digits);
}


/**
 * Parses what a person types in the Manual Entry form.
 * Accepts "1:30", "1.5" (hours), "1h 30m", "45m", "2h".
 * Returns integer seconds, or null when the text is not a duration.
 */
export function parseDurationInput(text) {
    const value = String(text ?? "").trim().toLowerCase();

    if (!value) {
        return null;
    }

    const clock = value.match(/^(\d+):([0-5]\d)$/);

    if (clock) {
        return Number(clock[1]) * SECONDS_PER_HOUR + Number(clock[2]) * SECONDS_PER_MINUTE;
    }

    const decimal = value.match(/^(\d+(?:\.\d+)?)$/);

    if (decimal) {
        return Math.round(Number(decimal[1]) * SECONDS_PER_HOUR);
    }

    const words = value.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/);

    if (words && (words[1] || words[2])) {
        return Number(words[1] || 0) * SECONDS_PER_HOUR + Number(words[2] || 0) * SECONDS_PER_MINUTE;
    }

    return null;
}