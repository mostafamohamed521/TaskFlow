// Mock only. Canonical projects belong to the Projects owner; this is a stand-in.
export const workspace = { id: 'ws-1', name: 'My Workspace' };
export const WORKSPACE_ID = workspace.id;
export const ACME_WORKSPACE_ID = workspace.id;
export const DEMO_USER_ID = 'demo-user';
export const DEMO_TODAY = '2026-11-13';
export const currentUserId = 'member-ahmed';

export const projects = [
    { id: 'p-oncology', workspaceId: 'ws-1', name: 'Precision Oncology CDSS' },
    { id: 'p-frontend', workspaceId: 'ws-1', name: 'Frontend Development' },
    { id: 'p-marketing', workspaceId: 'ws-1', name: 'Marketing Website' },
    { id: 'p-research', workspaceId: 'ws-1', name: 'Research Notes' }
];

export const members = [
    { id: 'member-ahmed', name: 'Ahmed', initials: 'AH', title: 'Product Manager' },
    { id: 'member-alaa', name: 'Alaa', initials: 'AL', title: 'Frontend Developer' },
    { id: 'member-mostafa', name: 'Mostafa', initials: 'MO', title: 'Backend Developer' },
    { id: 'member-sara', name: 'Sara', initials: 'SA', title: 'UX Designer' }
];

export const dateRanges = [
    { id: 'last30', start: '2026-10-18', end: '2026-11-16' },
    { id: 'this-week', start: '2026-11-10', end: '2026-11-16' },
    { id: 'last-week', start: '2026-11-03', end: '2026-11-09' }
];

export function getWorkspace() {
    return workspace;
}

export function listProjects(workspaceId = WORKSPACE_ID) {
    return projects.filter((project) => project.workspaceId === workspaceId);
}

export function listWorkspaceProjects(workspaceId = WORKSPACE_ID) {
    return listProjects(workspaceId);
}

export function getProject(projectId) {
    return projects.find((project) => project.id === projectId);
}

export function getProjectWorkspace(projectId) {
    const project = getProject(projectId);

    return project?.workspaceId ?? (projectId.startsWith('prj-') ? WORKSPACE_ID : null);
}

export function listAuthorizedProjects(workspaceId = WORKSPACE_ID) {
    return listProjects(workspaceId);
}
