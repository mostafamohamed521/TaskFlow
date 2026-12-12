/*
 * Pure graph helpers for task dependencies.
 *
 * A dependency is an edge: predecessorTaskId -> successorTaskId.
 */

import { isApiMode } from '../../api/client.js';

export const DEPENDENCY_TYPES = {
    FS: 'Finish-to-Start',
    SS: 'Start-to-Start'
};

/* The API stores finish-to-start links only. */
if (isApiMode()) {
    delete DEPENDENCY_TYPES.SS;
}


function buildSuccessorMap(dependencies) {
    const successorsByTask = new Map();

    dependencies.forEach((dependency) => {
        const successors = successorsByTask.get(dependency.predecessorTaskId) || [];

        successors.push(dependency.successorTaskId);
        successorsByTask.set(dependency.predecessorTaskId, successors);
    });

    return successorsByTask;
}


/*
 * Depth-first search for a path of task IDs from startTaskId to endTaskId.
 * Returns the path (including both ends) or null when no path exists.
 */
export function findPath(dependencies, startTaskId, endTaskId) {
    const successorsByTask = buildSuccessorMap(dependencies);
    const visited = new Set();

    function visit(taskId, path) {
        if (taskId === endTaskId) {
            return path;
        }

        if (visited.has(taskId)) {
            return null;
        }

        visited.add(taskId);

        const successors = successorsByTask.get(taskId) || [];

        for (const successorId of successors) {
            const foundPath = visit(successorId, [...path, successorId]);

            if (foundPath) {
                return foundPath;
            }
        }

        return null;
    }

    return visit(startTaskId, [startTaskId]);
}


/*
 * Adding predecessor -> successor creates a cycle when the predecessor is
 * already reachable from the successor. Returns the existing path
 * successor -> ... -> predecessor, or null when the edge is safe.
 */
export function findCyclePath(dependencies, predecessorTaskId, successorTaskId) {
    return findPath(dependencies, successorTaskId, predecessorTaskId);
}


export function hasDuplicate(dependencies, predecessorTaskId, successorTaskId) {
    return dependencies.some((dependency) => {
        return dependency.predecessorTaskId === predecessorTaskId
            && dependency.successorTaskId === successorTaskId;
    });
}


export function formatDependencyId(number) {
    return `DEP-${String(number).padStart(3, '0')}`;
}


export function getNextDependencyNumber(dependencies) {
    const numbers = dependencies.map((dependency) => {
        return Number(dependency.id.replace('DEP-', '')) || 0;
    });

    return Math.max(0, ...numbers) + 1;
}
