// Mock only. Canonical projects belong to the Projects owner; this is a stand-in.
export const workspace = { id: 'ws-1', name: 'My Workspace' };

export const projects = [
    { id: 'p-oncology', workspaceId: 'ws-1', name: 'Precision Oncology CDSS' },
    { id: 'p-frontend', workspaceId: 'ws-1', name: 'Frontend Development' },
    { id: 'p-marketing', workspaceId: 'ws-1', name: 'Marketing Website' },
    { id: 'p-research', workspaceId: 'ws-1', name: 'Research Notes' }
];
