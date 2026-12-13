/*
 * milestone {id, workspaceId, projectId, title, description, dueDate, status, linkedTaskIds, visibility}
 * status is stored as upcoming | in_progress | completed. Overdue is derived in milestone-model.js.
 * visibility: "internal" (default) or "client". Client Portal sharing is a choice, never automatic.
 * Changes are stored in the signed-in browser demo. Deleting a milestone never touches tasks.
 */
import { WORKSPACE_ID, ACME_WORKSPACE_ID } from './workspace-projects.js';
import { getSession } from './mock-auth-service.js';
import { store } from '../../core/storage.js';
import { isApiMode } from '../../api/client.js';

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => `tsk-onc-${String(from + index).padStart(2, '0')}`);

const calendarMilestones = [
    { id: 'mls-api-review', projectId: 'prj-website', title: 'API Review', dueDate: '2025-11-07' },
    { id: 'mls-release-prep', projectId: 'prj-mobile', title: 'Release Prep', dueDate: '2025-11-18' },
    { id: 'mls-beta-release', projectId: 'prj-mobile', title: 'Beta Release', dueDate: '2025-11-27' }
].map((item) => ({ description: '', status: 'upcoming', linkedTaskIds: [], visibility: 'internal', ...item }));

const oncologyMilestones = [
    { id: 'mls-onc-planning', title: 'Project Planning', description: 'Finalize project scope and plan', dueDate: '2026-11-10', status: 'completed', linkedTaskIds: range(1, 3) },
    { id: 'mls-onc-development', title: 'Development Phase', description: 'Implement core features', dueDate: '2026-11-20', status: 'in_progress', linkedTaskIds: range(4, 8) },
    { id: 'mls-onc-testing', title: 'Testing & QA', description: 'Test all features and fix issues', dueDate: '2026-11-25', status: 'upcoming', linkedTaskIds: range(9, 12) },
    { id: 'mls-onc-review', title: 'Client Review', description: 'Review with client and collect feedback', dueDate: '2026-12-01', status: 'upcoming', linkedTaskIds: range(13, 14) },
    { id: 'mls-onc-deployment', title: 'Final Deployment', description: 'Deploy to production', dueDate: '2026-12-05', status: 'upcoming', linkedTaskIds: range(15, 17) }
].map((item) => ({ projectId: 'prj-oncology', visibility: 'internal', ...item }));

const acmeMilestones = [
    { id: 'mls-acme-web-1', projectId: 'prj-acme-website', title: 'Design Approval', dueDate: '2025-10-20', status: 'completed' },
    { id: 'mls-acme-web-2', projectId: 'prj-acme-website', title: 'Development Complete', dueDate: '2025-11-12', status: 'completed' },
    { id: 'mls-acme-web-3', projectId: 'prj-acme-website', title: 'Final Review', dueDate: '2025-12-15', status: 'upcoming' },
    { id: 'mls-acme-mob-1', projectId: 'prj-acme-mobile', title: 'Prototype Sign-off', dueDate: '2025-11-05', status: 'completed' },
    { id: 'mls-acme-mob-2', projectId: 'prj-acme-mobile', title: 'Beta Release', dueDate: '2026-01-20', status: 'upcoming' },
    { id: 'mls-acme-api-1', projectId: 'prj-acme-api', title: 'API v1 Launch', dueDate: '2025-11-18', status: 'completed' }
].map((item) => ({ workspaceId: ACME_WORKSPACE_ID, description: '', linkedTaskIds: [], visibility: 'internal', ...item }));

const seedMilestones = [...calendarMilestones, ...oncologyMilestones, ...acmeMilestones].map((item) => ({ workspaceId: WORKSPACE_ID, ...item }));

const key = 'scheduling:milestones:' + (getSession()?.email ?? 'demo');
const saved = store.get(key);
/* API mode: there is no milestone endpoint, so no sample milestones are shown; milestones created on the page stay in this browser. */
export const milestones = Array.isArray(saved) ? saved : (isApiMode() ? [] : seedMilestones);
const persist = () => store.set(key,milestones);


export function listProjectMilestones(projectId) {
    return milestones.filter((item) => item.projectId === projectId);
}


export function createMilestone(input) {
    const milestone = { id: `mls-demo-${crypto.randomUUID()}`, workspaceId: WORKSPACE_ID, ...input };

    milestones.push(milestone);
    persist();

    return milestone;
}


export function updateMilestone(id, changes) {
    const milestone = milestones.find((item) => item.id === id);

    if (!milestone) return null;
    Object.assign(milestone, changes);
    persist();

    return milestone;
}


export function deleteMilestone(id) {
    const index = milestones.findIndex((item) => item.id === id);

    if (index >= 0) {
        milestones.splice(index, 1);
        persist();
    }
}
