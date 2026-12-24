/* Local fixtures for the Workspace demo. */
const workspaceSeed = {
    ws: [
        {id:'ws1',name:'My Creative Studio',type:'Freelancer',role:'Owner',desc:'Creative projects, client work, and collaboration.',upd:'2 hours ago',members:1,projects:5},
        {id:'ws2',name:'Northstar Studio',type:'Team',role:'Admin',desc:'Product design, development, and delivery.',upd:'5 hours ago',members:8,projects:6},
        {id:'ws3',name:'TaskFlow Development',type:'Team',role:'Member',desc:'Building and improving the TaskFlow platform.',upd:'Yesterday',members:4,projects:3},
        {id:'ws4',name:'Personal Planning',type:'Personal',role:'Owner',desc:'My personal tasks, goals, and learning plans.',upd:'2 days ago',members:1,projects:2}
    ],
    proj: ['Landing Redesign','Brand Refresh','Client Portal','TaskFlow Web App'].map((name,i) => ({id:'p'+(i+1),name,pr:[85,60,40,90][i]})),
    members: [
        ['MM','Mostafa Mohamed','mostafa','Owner',1],
        ['AR','Ahmed Reda','ahmed','Admin',3],
        ['AE','Alaa Essam','alaa','Member',5],
        ['AA','Ahd Ammar','ahd','Member',6],
        ['EM','Eman Mohamed','eman','Member',7]
    ].map(([i,n,email,r,day]) => ({i,n,e:email+'@example.com',r,j:'Nov '+day+', 2026',st:'Active'})),
    inv: [
        ['OA','Omar Ahmed','omar.ahmed','Admin',10,17,'Pending'],
        ['NS','Nour Salama','nour.salama','Member',10,17,'Pending'],
        ['MK','Maha Khaled','maha.khaled','Viewer',11,18,'Pending'],
        ['AH','Ahmed Hassan','ahmed.hassan','Member',8,0,'Accepted'],
        ['ES','Eman Said','eman.said','Owner',7,0,'Accepted'],
        ['YZ','Yara Zaki','yara.zaki','Admin',4,11,'Expired']
    ].map(([i,n,email,r,sent,expires,st]) => ({
        i,n,e:email+'@example.com',r,s:'Nov '+sent+', 2026',x:expires ? 'Nov '+expires+', 2026' : '—',st
    }))
};
const workspaceStoreKey = 'tf:workspace-demo';
function readWorkspaceDemo() {
    try {
        return {...workspaceSeed, ...JSON.parse(localStorage.getItem(workspaceStoreKey) || '{}')};
    } catch {
        return workspaceSeed;
    }
}
/* API mode: ahmed-loader.js puts the server data in window.__TF_BUNDLE before this script runs. */
const LIVE = window.__TF_BUNDLE || null;
const DB = LIVE ? {ws:LIVE.ws,proj:LIVE.proj,members:LIVE.members,inv:LIVE.inv,arch:LIVE.arch,projectMembers:LIVE.projectMembers,projectInvitations:[],projectFixtures:true,restoredProjects:0} : readWorkspaceDemo();
const save = LIVE ? () => {} : () => localStorage.setItem(workspaceStoreKey,JSON.stringify(DB));
const workspaceId = new URLSearchParams(location.search).get('workspace');
const activeWorkspace = LIVE ? LIVE.active : (DB.ws.find(workspace => workspace.id === workspaceId) || DB.ws.find(workspace => !workspace.archived) || DB.ws[0]);
/* Shown by a page when a live call fails (the error text comes from the API). */
const liveError = (error, target) => {
    const text = (error && error.message) || 'Something went wrong. Please try again.';
    const box = target || document.getElementById('msg');
    if (box) { box.textContent = text; box.className = 'err'; } else { import('../../modules/toast-manager.js').then((m) => m.showToast(text, { type: 'error' })); }
};
