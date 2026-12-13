import { isValidISODate } from '../dates/ahd-date-utils.js';

export const TITLE_MAX_LENGTH = 80;
export const DESCRIPTION_MAX_LENGTH = 160;
export const VISIBILITY_VALUES = ['internal', 'client-shared'];


/*
 * Validates the editable milestone fields.
 *
 * projectTaskIds is the list of task IDs that belong to the milestone's
 * project. Any linked task outside that list is rejected.
 *
 * Returns an object of field name -> error message (empty when valid).
 */
export function validateMilestoneInput(input, projectTaskIds) {
    const errors = {};
    const title = (input.title || '').trim();
    const description = (input.description || '').trim();

    if (title === '') {
        errors.title = 'Enter a milestone title.';
    } else if (title.length > TITLE_MAX_LENGTH) {
        errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
    }

    if (description.length > DESCRIPTION_MAX_LENGTH) {
        errors.description = `Description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer.`;
    }

    if (!input.dueDate) {
        errors.dueDate = 'Choose a due date.';
    } else if (!isValidISODate(input.dueDate)) {
        errors.dueDate = 'Enter a valid due date.';
    }

    if (!VISIBILITY_VALUES.includes(input.visibility)) {
        errors.visibility = 'Choose who can see this milestone.';
    }

    const linkedTaskIds = input.linkedTaskIds || [];
    const hasForeignTask = linkedTaskIds.some((taskId) => {
        return !projectTaskIds.includes(taskId);
    });

    if (hasForeignTask) {
        errors.linkedTaskIds = 'Only tasks from this project can be linked.';
    }

    return errors;
}
