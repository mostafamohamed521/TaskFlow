import { getSession } from './mock-auth-service.js';
import { isApiMode, call } from '../../api/client.js';
/*
 * Mock dependency repository for the signed-in browser demo.
 *
 * dependency {
 *   id, projectId, predecessorTaskId, successorTaskId,
 *   type: "FS" | "SS", createdOn: "YYYY-MM-DD"
 * }
 *
 * Data is stored under the demo account in this browser.
 * The Gantt page should read from listDependencies() once it is wired
 * to the shared mock data.
 */

const savedDependencies = [
    {
        id: 'DEP-001',
        projectId: 'prj-website',
        predecessorTaskId: 'tsk-120',
        successorTaskId: 'tsk-121',
        type: 'FS',
        createdOn: '2026-11-10'
    },
    {
        id: 'DEP-002',
        projectId: 'prj-website',
        predecessorTaskId: 'tsk-121',
        successorTaskId: 'tsk-122',
        type: 'FS',
        createdOn: '2026-11-11'
    },
    {
        id: 'DEP-003',
        projectId: 'prj-website',
        predecessorTaskId: 'tsk-122',
        successorTaskId: 'tsk-123',
        type: 'FS',
        createdOn: '2026-11-12'
    }
];


/* API mode: dependencies are finish-to-start links stored by the server (GET /projects/{id}/gantt, POST/DELETE
   /tasks/{id}/dependencies). Saving a project's list sends only the links that were added or removed. */
const LIVE = isApiMode() ? await import('../api/live-time-data.js') : null;
let liveDeps = [];
let liveChain = Promise.resolve();
const linkId = (successor, predecessor) => `${predecessor}>${successor}`;

async function loadLiveDeps() {
    const snapshot = await LIVE.hydrate();
    const lists = await Promise.all(snapshot.projects.map((project) => call((api) => api.gantt.get(project.id)).then((gantt) => gantt.links.map((link) => ({
        id: linkId(link.taskId, link.dependsOnTaskId), projectId: project.id, predecessorTaskId: link.dependsOnTaskId, successorTaskId: link.taskId, type: 'FS', createdOn: ''
    }))).catch(() => [])));

    return lists.flat();
}

if (LIVE) {
    liveDeps = await loadLiveDeps();
}

const dependencyKey = 'taskflow.scheduling.dependencies.v1:' + (getSession()?.email ?? 'demo');
function readDependencies() {
    if (LIVE) {
        return liveDeps;
    }

    try {
        const saved = JSON.parse(localStorage.getItem(dependencyKey));
        return Array.isArray(saved) ? saved : savedDependencies;
    } catch {
        return savedDependencies;
    }
}
function copyDependencies(dependencies) {
    return dependencies.map((dependency) => ({ ...dependency }));
}


export function listDependencies(projectId) {
    return copyDependencies(
        readDependencies().filter((dependency) => dependency.projectId === projectId)
    );
}


/* Replaces the saved dependencies of one project with the given list. */
export function saveDependencies(projectId, dependencies) {
    if (LIVE) {
        const before = liveDeps.filter((dependency) => dependency.projectId === projectId);
        const key = (dependency) => linkId(dependency.successorTaskId, dependency.predecessorTaskId);
        const added = dependencies.filter((dependency) => !before.some((old) => key(old) === key(dependency)));
        const removed = before.filter((old) => !dependencies.some((dependency) => key(dependency) === key(old)));

        liveDeps = [...liveDeps.filter((dependency) => dependency.projectId !== projectId), ...copyDependencies(dependencies).map((dependency) => ({ ...dependency, id: key(dependency), type: 'FS' }))];
        liveChain = liveChain.then(async () => {
            for (const link of removed) await call((api) => api.gantt.removeDependency(link.successorTaskId, link.predecessorTaskId));
            for (const link of added) await call((api) => api.gantt.addDependency(link.successorTaskId, link.predecessorTaskId));
        }).catch(async (error) => {
            LIVE.reportWriteError(error);
            liveDeps = await loadLiveDeps().catch(() => liveDeps);
            window.dispatchEvent(new CustomEvent('tf:dependencies-change'));
        });

        return;
    }

    const next=[...readDependencies().filter(dependency=>dependency.projectId!==projectId),...copyDependencies(dependencies)];
    localStorage.setItem(dependencyKey,JSON.stringify(next));
}


export function listAllDependencies() {
    return copyDependencies(readDependencies());
}
