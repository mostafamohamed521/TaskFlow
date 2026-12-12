import { isApiMode } from '../../api/client.js';

function realTodayKey() {
    const now = new Date();

    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

// Workspace dates are "YYYY-MM-DD" keys in Africa/Cairo (UTC+02:00 in November).
// Timestamps carry the explicit +02:00 offset, so the first 10 characters are the local day.
export const WORKSPACE_TIMEZONE = 'Africa/Cairo';

export function toDateKey(isoTimestamp, timeZone) {
    return timeZone ? getDateKey(isoTimestamp,timeZone) : isoTimestamp.slice(0, 10);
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

/* API mode: "today" is the real date, not the fixed demo day. */
export const DEMO_TODAY = isApiMode() ? realTodayKey() : '2026-11-12';
export const padTwo = n => String(n).padStart(2, '0');
export const parseKey = key => new Date(`${key}T00:00:00Z`);
export const format = formatWith;
export const formatDisplayDate = key => key ? format(key, {month:'short',day:'numeric',year:'numeric'}) : '—';
export const formatDate = formatDisplayDate;
export const formatDateKeyShort = formatDisplayDate;
export const formatDateKeyLong = key => format(key,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
export const formatMonthDay = formatShortDate;
export const formatWeekdayShort = formatWeekday;
export const weekdayLabel = formatWeekday;
export const shiftDateKey = addDays;
export const compareISODates = (a,b) => a.localeCompare(b);
export const formatMinutesAsHours = minutes => formatHours(minutes * 60);
export function resolveTimeZone(preferences = {}) {
    try {
        return new Intl.DateTimeFormat('en-US',{timeZone:preferences.timeZone || preferences.timezone || WORKSPACE_TIMEZONE}).resolvedOptions().timeZone;
    } catch {
        return WORKSPACE_TIMEZONE;
    }
}
function partsAt(date,timeZone) {
    const options = {timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
    return Object.fromEntries(new Intl.DateTimeFormat('en-GB',options).formatToParts(date).map(({type,value})=>[type,value]));
}
export function getDateKey(value,timeZone=WORKSPACE_TIMEZONE) {
    const {year,month,day}=partsAt(new Date(value),timeZone);
    return `${year}-${month}-${day}`;
}
export const todayKey = zone => getDateKey(new Date(),zone);
export const getToday = todayKey;
export const getTodayKey = todayKey;
export function zonedTimeToDate(key,time,zone=WORKSPACE_TIMEZONE) {
    const target=Date.parse(`${key}T${time.slice(0,5)}:00Z`);
    if (!Number.isFinite(target)) return new Date(NaN);
    let value=target;
    for(let i=0;i<3;i++){
        const p=partsAt(new Date(value),zone);
        const observed=Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
        if(observed===target)return new Date(value);
        value+=target-observed;
    }
    return new Date(NaN);
}
export function zonedDateTimeToIso(key,time,zone) {
    const date=zonedTimeToDate(key,time,zone);
    return Number.isNaN(date.getTime())?'':date.toISOString();
}
export function getTimeInputValue(value,zone=WORKSPACE_TIMEZONE) {
    const {hour,minute}=partsAt(new Date(value),zone);
    return `${hour}:${minute}`;
}
export const formatClockTime = (value,timeZone=WORKSPACE_TIMEZONE) => new Intl.DateTimeFormat('en-US',{timeZone,hour:'2-digit',minute:'2-digit'}).format(new Date(value));
export const formatTime = value => /(?:Z|[+-]\d\d:\d\d)$/.test(value)?formatClockTime(value):formatClockTime(value+'Z','UTC');
export const formatTimeRange = (start,end) => `${formatClockTime(start)} – ${formatClockTime(end)}`;
export const formatDuration = seconds => `${Math.floor(seconds/3600)}h ${padTwo(Math.floor(seconds%3600/60))}m`;
export const formatDurationShort = formatDuration;
export function getWeekStartKey(key,start='monday') {
    const weekday=typeof start==='number'?start:({sunday:0,monday:1,saturday:6}[String(start).toLowerCase()]??1);
    return addDays(key,-((parseKey(key).getUTCDay()-weekday+7)%7));
}
export const startOfWeek = key => getWeekStartKey(key,'sunday');
export const getRange = ({start,count}) => Array.from({length:count},(_,i)=>addDays(start,i));
export const getWeekDayKeys = key => getRange({start:key,count:7});
export const listDays = ({from,to}) => listDateKeys(from,to);
export const formatWeekRange = key => formatRange(key,addDays(key,6));
export function getWeekRange(key,offset=0,start='monday') {
    const from=addDays(getWeekStartKey(key,start),offset*7);
    return {from,to:addDays(from,6)};
}
export function addMonths(key,amount) {
    const date=parseKey(`${key.slice(0,7)}-01`);
    date.setUTCMonth(date.getUTCMonth()+amount);
    return date.toISOString().slice(0,10);
}
export const getMonthGridDates = key => getRange({start:startOfWeek(`${key.slice(0,7)}-01`),count:42});

/* Added during backend integration: milestone-validation.js imports this name, which was missing
   (the Milestones page failed to load because of it). True only for a real calendar date "YYYY-MM-DD". */
export const isValidISODate = value => typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && parseKey(value).toISOString().slice(0, 10) === value;
