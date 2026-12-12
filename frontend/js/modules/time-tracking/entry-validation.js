/*
 * Shared validation for manual time entries (add and edit use the same rules).
 *
 * Date and times are interpreted in the demo workspace time zone and
 * converted to UTC ISO strings. Entries cannot span midnight; an overnight
 * session must be split into two entries.
 */

import { getTaskOptionById } from '../../data/time-entries.js';
import { getTodayKey, zonedDateTimeToIso } from '../dates/ahd-date-utils.js';

export const MAX_NOTE_LENGTH = 200;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;


function hasValidDateAndTimes(values) {
    return DATE_PATTERN.test(values.date)
        && TIME_PATTERN.test(values.startTime)
        && TIME_PATTERN.test(values.endTime);
}


export function getIntervalSeconds(values) {
    if (!hasValidDateAndTimes(values)) {
        return null;
    }

    const startMs = Date.parse(zonedDateTimeToIso(values.date, values.startTime));
    const endMs = Date.parse(zonedDateTimeToIso(values.date, values.endTime));

    return Math.round((endMs - startMs) / 1000);
}


function validateTask(values, errors) {
    if (!getTaskOptionById(values.taskId)) {
        errors.taskId = 'Select the project and task this time belongs to.';
    }
}


function validateDate(values, errors, keepsSchedule) {
    if (!DATE_PATTERN.test(values.date)) {
        errors.date = 'Enter the date this work happened.';

        return;
    }

    if (!keepsSchedule && values.date > getTodayKey()) {
        errors.date = 'The date cannot be in the future. Choose today or an earlier day.';
    }
}


function validateTimes(values, errors, now, keepsSchedule) {
    if (!TIME_PATTERN.test(values.startTime)) {
        errors.startTime = 'Enter a start time, for example 09:00.';
    }

    if (!TIME_PATTERN.test(values.endTime)) {
        errors.endTime = 'Enter an end time, for example 11:30.';
    }

    if (!hasValidDateAndTimes(values)) {
        return;
    }

    const durationSeconds = getIntervalSeconds(values);

    if (durationSeconds <= 0) {
        errors.interval = 'End time must be later than start time. The duration cannot be zero or negative. '
            + 'For overnight work, split it into two entries.';

        return;
    }

    const endMs = Date.parse(zonedDateTimeToIso(values.date, values.endTime));

    if (!keepsSchedule && endMs > now.getTime()) {
        errors.endTime = 'End time is in the future. Enter a time that has already passed.';
    }
}


function validateNote(values, errors) {
    if (values.note.length > MAX_NOTE_LENGTH) {
        errors.note = `Note is ${values.note.length} characters. Shorten it to ${MAX_NOTE_LENGTH} or fewer.`;
    }
}


/*
 * originalValues is passed when editing. If the date and times are unchanged,
 * the "not in the future" rules are skipped so notes, task and billable status
 * of an existing entry can still be edited.
 */
export function validateEntryForm(values, now = new Date(), originalValues = null) {
    const errors = {};
    const keepsSchedule = Boolean(originalValues)
        && originalValues.date === values.date
        && originalValues.startTime === values.startTime
        && originalValues.endTime === values.endTime;

    validateTask(values, errors);
    validateDate(values, errors, keepsSchedule);
    validateTimes(values, errors, now, keepsSchedule);
    validateNote(values, errors);

    if (Object.keys(errors).length > 0) {
        return { isValid: false, errors, entry: null };
    }

    const task = getTaskOptionById(values.taskId);

    return {
        isValid: true,
        errors,
        entry: {
            taskId: task.taskId,
            projectId: task.projectId,
            startedAt: zonedDateTimeToIso(values.date, values.startTime),
            endedAt: zonedDateTimeToIso(values.date, values.endTime),
            durationSeconds: getIntervalSeconds(values),
            note: values.note,
            isBillable: values.isBillable
        }
    };
}
