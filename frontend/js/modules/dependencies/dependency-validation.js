import { DEPENDENCY_TYPES, findCyclePath, hasDuplicate } from './dependency-graph.js';

/*
 * Validates a new dependency.
 *
 * context: {
 *   dependencies: existing dependencies of the project,
 *   projectTaskIds: IDs of the tasks in the project,
 *   getTaskTitle: (taskId) => title
 * }
 *
 * Returns { errors, kind } where errors maps a field name to a message and
 * kind names the rule that failed (used to pick the warning panel copy):
 * "missing", "self", "other-project", "duplicate", "cycle" or null.
 */
export function validateNewDependency(input, context) {
    const errors = {};
    const { predecessorTaskId, successorTaskId, type } = input;

    if (!predecessorTaskId) {
        errors.predecessorTaskId = 'Choose a predecessor task.';
    }

    if (!successorTaskId) {
        errors.successorTaskId = 'Choose a successor task.';
    }

    if (!DEPENDENCY_TYPES[type]) {
        errors.type = 'Choose a dependency type.';
    }

    if (errors.predecessorTaskId || errors.successorTaskId || errors.type) {
        return { errors, kind: 'missing' };
    }

    return validateRelationship(predecessorTaskId, successorTaskId, context);
}


function validateRelationship(predecessorTaskId, successorTaskId, context) {
    const { dependencies, projectTaskIds, getTaskTitle } = context;
    const bothInProject = projectTaskIds.includes(predecessorTaskId)
        && projectTaskIds.includes(successorTaskId);

    if (!bothInProject) {
        return {
            errors: { successorTaskId: 'Only tasks from this project can be linked.' },
            kind: 'other-project'
        };
    }

    if (predecessorTaskId === successorTaskId) {
        return {
            errors: { successorTaskId: 'A task cannot depend on itself. Choose a different successor.' },
            kind: 'self'
        };
    }

    if (hasDuplicate(dependencies, predecessorTaskId, successorTaskId)) {
        return {
            errors: { successorTaskId: 'This dependency already exists in the list below.' },
            kind: 'duplicate'
        };
    }

    const cyclePath = findCyclePath(dependencies, predecessorTaskId, successorTaskId);

    if (cyclePath) {
        const titles = [predecessorTaskId, ...cyclePath].map(getTaskTitle);

        return {
            errors: { successorTaskId: `This would create a cycle: ${titles.join(' \u2192 ')}.` },
            kind: 'cycle'
        };
    }

    return { errors: {}, kind: null };
}
