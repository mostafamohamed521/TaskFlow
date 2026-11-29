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
        projectId: 'prj-oncology',
        predecessorTaskId: 'tsk-120',
        successorTaskId: 'tsk-121',
        type: 'FS',
        createdOn: '2026-11-10'
    },
    {
        id: 'DEP-002',
        projectId: 'prj-oncology',
        predecessorTaskId: 'tsk-121',
        successorTaskId: 'tsk-122',
        type: 'FS',
        createdOn: '2026-11-11'
    },
    {
        id: 'DEP-003',
        projectId: 'prj-oncology',
        predecessorTaskId: 'tsk-122',
        successorTaskId: 'tsk-123',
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
