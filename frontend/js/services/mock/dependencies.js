/*
 * Mock dependency repository (in memory).
 *
 * dependency {
 *   id, projectId, predecessorTaskId, successorTaskId,
 *   type: "FS" | "SS", createdOn: "YYYY-MM-DD"
 * }
 *
 * Data resets when the page reloads. Nothing is sent to a server.
 * The Gantt page should read from listDependencies() once it is wired
 * to the shared mock data.
 */

const savedDependencies = [
    {
        id: 'DEP-001',
        projectId: 'p-oncology',
        predecessorTaskId: 't-p-oncology-1',
        successorTaskId: 't-p-oncology-2',
        type: 'FS',
        createdOn: '2026-11-10'
    },
    {
        id: 'DEP-002',
        projectId: 'p-oncology',
        predecessorTaskId: 't-p-oncology-2',
        successorTaskId: 't-p-oncology-3',
        type: 'FS',
        createdOn: '2026-11-11'
    },
    {
        id: 'DEP-003',
        projectId: 'p-oncology',
        predecessorTaskId: 't-p-oncology-3',
        successorTaskId: 't-p-oncology-4',
        type: 'FS',
        createdOn: '2026-11-12'
    }
];


function copyDependencies(dependencies) {
    return dependencies.map((dependency) => ({ ...dependency }));
}


export function listDependencies(projectId) {
    return copyDependencies(
        savedDependencies.filter((dependency) => dependency.projectId === projectId)
    );
}


/* Replaces the saved dependencies of one project with the given list. */
export function saveDependencies(projectId, dependencies) {
    for (let index = savedDependencies.length - 1; index >= 0; index -= 1) {
        if (savedDependencies[index].projectId === projectId) {
            savedDependencies.splice(index, 1);
        }
    }

    savedDependencies.push(...copyDependencies(dependencies));
}


export function listAllDependencies() {
    return copyDependencies(savedDependencies);
}
