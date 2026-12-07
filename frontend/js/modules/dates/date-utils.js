/* ========================================
   DATE & TIMEZONE UTILITIES
   Shared calendar-date ("YYYY-MM-DD") and timezone helpers.
   Preserves all existing exports for Reports while adding
   timezone-aware week/day helpers for Time Tracking.
======================================== */

export const WORKSPACE_TIMEZONE = "Africa/Cairo";

const WEEKDAY_INDEX = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6
};

const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];


/** Resolves a valid IANA timezone from preferences or browser fallback. */
export function resolveTimeZone(preferences = {}) {
    const candidate = preferences?.timeZone;

    if (candidate) {
        try {
            new Intl.DateTimeFormat("en-US", { timeZone: candidate });
            return candidate;
        } catch (error) {
            // Fall through to workspace default.
        }
    }

    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || WORKSPACE_TIMEZONE;
    } catch (error) {
        return WORKSPACE_TIMEZONE;
    }
}


/**
 * Returns "YYYY-MM-DD" for an ISO timestamp.
 * When timeZone is omitted, preserves the timestamp's local date prefix.
 */
export function toDateKey(isoTimestamp, timeZone = null) {
    if (!isoTimestamp) {
        return "";
    }

    if (!timeZone) {
        return String(isoTimestamp).slice(0, 10);
    }

    const date = new Date(isoTimestamp);

    if (Number.isNaN(date.getTime())) {
        return String(isoTimestamp).slice(0, 10);
    }

    const parts = {};

    new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(date).forEach((part) => {
        parts[part.type] = part.value;
    });

    return `${parts.year}-${parts.month}-${parts.day}`;
}


/** Returns today's "YYYY-MM-DD" calendar key in the given timezone. */
export function todayKey(timeZone = WORKSPACE_TIMEZONE) {
    return toDateKey(new Date().toISOString(), timeZone);
}


/** Shifts a "YYYY-MM-DD" calendar key by an integer number of days. */
export function addDays(dateKey, days) {
    const date = new Date(`${dateKey}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}


/** Returns inclusive list of "YYYY-MM-DD" keys from startKey to endKey. */
export function listDateKeys(startKey, endKey) {
    const keys = [];

    for (let key = startKey; key <= endKey; key = addDays(key, 1)) {
        keys.push(key);
    }

    return keys;
}


/** Alias for listDateKeys accepting a { from, to } range object. */
export function listDays(range) {
    if (!range || !range.from || !range.to || range.to < range.from) {
        return [];
    }

    return listDateKeys(range.from, range.to);
}


/**
 * Computes a 7-day { from, to } week range for anchorKey + weekOffset.
 * weekStart can be "monday", "sunday", etc., or day index 0..6.
 */
export function getWeekRange(anchorKey, weekOffset = 0, weekStart = "monday") {
    const startIndex = typeof weekStart === "number"
        ? weekStart
        : (WEEKDAY_INDEX[String(weekStart || "monday").toLowerCase()] ?? 1);

    const anchorDate = new Date(`${anchorKey}T12:00:00Z`);
    const dayOfWeek = anchorDate.getUTCDay();
    const diffToStart = (dayOfWeek - startIndex + 7) % 7;
    const from = addDays(anchorKey, -diffToStart + weekOffset * 7);

    return {
        from,
        to: addDays(from, 6)
    };
}


function formatWith(dateKey, options) {
    const date = new Date(`${dateKey}T12:00:00Z`);

    return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(date);
}


export function formatShortDate(dateKey) {
    return formatWith(dateKey, { month: "short", day: "numeric" });
}


export function formatFullDate(dateKey) {
    return formatWith(dateKey, { month: "short", day: "numeric", year: "numeric" });
}


export function formatWeekday(dateKey) {
    return formatWith(dateKey, { weekday: "short" });
}


/** Formats the wall-clock time in a date-time string without shifting date-only event times. */
export function formatTime(dateTime) {
    const match = String(dateTime || "").match(/T(\d{2}):(\d{2})/);

    if (!match) {
        return "";
    }

    const hour = Number(match[1]);
    const minute = match[2];
    const hour12 = hour % 12 || 12;
    const period = hour < 12 ? "AM" : "PM";

    return `${hour12}:${minute} ${period}`;
}


export function weekdayLabel(dateKey) {
    const index = new Date(`${dateKey}T12:00:00Z`).getUTCDay();

    return SHORT_WEEKDAYS[index] || formatWeekday(dateKey);
}


export function formatRange(startKey, endKey) {
    return `${formatShortDate(startKey)}, ${startKey.slice(0, 4)} \u2013 ${formatShortDate(endKey)}, ${endKey.slice(0, 4)}`;
}


export function formatHours(seconds) {
    const hours = seconds / 3600;

    return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}


/**
 * Converts a calendar date ("YYYY-MM-DD") and time ("HH:MM") in timeZone
 * to a UTC Date instance, preserving local wall-clock time accurately.
 */
export function zonedTimeToDate(dateKey, timeText, timeZone = WORKSPACE_TIMEZONE) {
    const [year, month, day] = dateKey.split("-").map(Number);
    const [hour, minute] = String(timeText || "00:00").split(":").map(Number);
    const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);

    try {
        const parts = {};

        new Intl.DateTimeFormat("en-US", {
            timeZone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hourCycle: "h23"
        }).formatToParts(new Date(utcGuess)).forEach((part) => {
            parts[part.type] = Number(part.value);
        });

        const zonedAsUtc = Date.UTC(
            parts.year,
            parts.month - 1,
            parts.day,
            parts.hour,
            parts.minute,
            parts.second
        );
        const offsetMs = zonedAsUtc - utcGuess;

        return new Date(utcGuess - offsetMs);
    } catch (error) {
        return new Date(utcGuess);
    }
}
