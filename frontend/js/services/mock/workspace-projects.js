// Mock only. Canonical projects belong to the Projects owner; this is a stand-in.
export const workspace = { id: 'ws-1', name: 'My Workspace' };

export const projects = [
    { id: 'p-oncology', workspaceId: 'ws-1', name: 'Precision Oncology CDSS' },
    { id: 'p-frontend', workspaceId: 'ws-1', name: 'Frontend Development' },
    { id: 'p-marketing', workspaceId: 'ws-1', name: 'Marketing Website' },
    { id: 'p-research', workspaceId: 'ws-1', name: 'Research Notes' },
    { id: 'prj-oncology', workspaceId: 'ws-1', name: 'ResistMap Platform' },
    { id: 'prj-website', workspaceId: 'ws-1', name: 'Website Redesign' },
    { id: 'prj-mobile', workspaceId: 'ws-1', name: 'Mobile App' },
    { id: 'prj-internal', workspaceId: 'ws-1', name: 'TaskFlow Web App' }
];

import '../../shell/live-identity.js';

/* API mode: the real workspace, its projects and members replace the demo ones (see services/api/live-time-data.js). */
const LIVE = (await import('../../api/client.js')).isApiMode() ? await (await import('../api/live-time-data.js')).hydrate().catch(() => null) : null;

if (LIVE) {
    workspace.id = LIVE.workspaceId ?? 'no-workspace';
    workspace.name = LIVE.workspaceName ?? '';
    projects.splice(0, projects.length, ...LIVE.projects);
}

export const WORKSPACE_ID = workspace.id;
export const ACME_WORKSPACE_ID = WORKSPACE_ID;
export const DEMO_USER_ID = LIVE?.userId ?? 'member-ahd';
export const currentUserId = DEMO_USER_ID;
export { DEMO_TODAY } from '../../modules/dates/date-utils.js';
export const members = LIVE ? LIVE.members.map(member => ({id: member.id, name: member.name, role: member.role})) : [
    {id: DEMO_USER_ID, name: 'Ahd Ammar', role: 'Frontend Developer'},
    {id: 'member-alaa', name: 'Alaa Salem', role: 'Full Stack Developer'},
    {id: 'member-ahmed', name: 'Ahmed Reda', role: 'DevOps Engineer'}
];

/* API mode: ranges are built around the real current month. */
function liveRanges() {
    const now = new Date();
    const pad = value => String(value).padStart(2, '0');
    const key = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const label = (from, to) => `${from.toLocaleDateString('en-US', {month: 'short', day: 'numeric'})} – ${to.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})}`;
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const lastStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastEnd = new Date(now.getFullYear(), now.getMonth(), 0);

    return [
        {id: 'this-month', label: label(monthStart, monthEnd), from: key(monthStart), to: key(monthEnd)},
        {id: 'last-month', label: label(lastStart, lastEnd), from: key(lastStart), to: key(lastEnd)}
    ];
}

export const dateRanges = LIVE ? liveRanges() : [
    {id:'november',label:'Nov 1 – Nov 30, 2026',from:'2026-11-01',to:'2026-11-30'},
    {id:'first-half',label:'Nov 1 – Nov 15, 2026',from:'2026-11-01',to:'2026-11-15'}
];
export const getWorkspace = () => workspace;
export const getProject = id => projects.find(project => project.id === id);
export const getProjectWorkspace = id => getProject(id)?.workspaceId;
export const listWorkspaceProjects = id => projects.filter(project => project.workspaceId === id);
export const listProjects = listWorkspaceProjects;
export const listAuthorizedProjects = listWorkspaceProjects;
