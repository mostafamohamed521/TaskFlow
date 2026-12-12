/* Project fixtures extend the shared browser demo without replacing saved workspaces. */
const P = workspaceIcons;
Object.assign(P, {
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 4v3"/>',
    pencil:'<path d="m4 16 12-12 4 4L8 20H4Zm9-9 4 4"/>',
    brief:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V4h8v3M2 13h20"/>',
    chev:'<path d="m5 9 7 7 7-7"/>',
    box:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v12h14V9m-10 4h6"/>',
    pause:'<circle cx="12" cy="12" r="9"/><path d="M9 8v8m6-8v8"/>'
});
const COLORS = ['#128327','#177ca4','#873bc0','#ef8b28','#d95155','#85898b'];
const dots = selected => '<div class="dots" aria-label="Project color">'+COLORS.map((color,index) =>
    '<button type="button" class="dot '+(color===selected?'on':'')+'" style="--project-swatch:'+color+'" data-color="'+color+
    '" aria-label="'+['Green','Blue','Purple','Orange','Red','Gray'][index]+'" aria-pressed="'+(color===selected)+'"></button>').join('')+'</div>';
const projectSamples = [
    ['p1','Landing Redesign','Redesign the product landing page to improve conversions and user engagement.',12,85,'In Progress','monitor','l','Nov 12, 2026',['MR','AE','AA','ES']],
    ['p2','Brand Refresh','Update the brand identity, visual assets, and design guidelines.',8,60,'In Progress','brush','o','Nov 11, 2026',['MR','AR','AA']],
    ['p3','Client Portal','Build a secure portal for clients to track projects, tasks, and deliverables.',14,40,'On Hold','layers','p','Nov 10, 2026',['AR','ES','AE','YZ']],
    ['p4','TaskFlow Web App','Develop new features and improvements for the TaskFlow web application.',18,90,'In Progress','code','b','Nov 12, 2026',['MR','AA','AE','ES','AR']],
    ['p5','Portfolio Launch','Create and launch a professional portfolio showcasing our work and services.',10,100,'Completed','bolt','l','Nov 8, 2026',['MR','AE','AA']]
].map(([id,name,d,t,pr,st,ico,tone,u,m]) => ({id,name,d,t,pr,st,ico,tone,u,m}));
DB.proj = DB.projectFixtures ? DB.proj : projectSamples.map(project => ({...project,...DB.proj.find(item => item.id===project.id)}))
    .concat(DB.proj.filter(item => !projectSamples.some(sample => sample.id===item.id)));
DB.projectFixtures = true;
if (!LIVE) DB.arch ??= [
    {id:'arch1',n:'Marketing Website v1',d:'Initial version of the marketing website and landing pages.',on:'Nov 25, 2026',by:'Mostafa Mohamed',t:9},
    {id:'arch2',n:'Brand Guidelines 2025',d:'Brand identity, visual system, and design assets.',on:'Nov 19, 2026',by:'Ahmed Reda',t:6},
    {id:'arch3',n:'Client Onboarding Pilot',d:'Pilot workflow for new client onboarding and setup.',on:'Nov 08, 2026',by:'Mostafa Mohamed',t:12}
];
const websiteProject = {
    id:'website',name:'Website Redesign',d:'Refresh the website experience, improve navigation, and launch a responsive design.',
    st:'In Progress',sd:'2026-11-30',dd:'2026-12-21',priority:'Medium',vis:'Workspace members',color:COLORS[0],
    t:12,pr:42,m:['MR','AE','AA','ES'],ico:'monitor',workspace:'ws1'
};
const projectId = new URLSearchParams(location.search).get('project');
const currentProject = LIVE
    ? (DB.proj.find(project => project.id===projectId) || DB.arch.map(item => item.project).find(project => project?.id===projectId) || DB.proj[0] || {id:'',name:'No project yet',d:'',t:0,pr:0,st:'Planning',m:[]})
    : (DB.proj.find(project => project.id===projectId) || DB.website || websiteProject);
const projectURL = (route,id=currentProject.id) => route+'.html?project='+encodeURIComponent(id);
const projectTone = status => ({'In Progress':'b','On Hold':'o',Completed:'',Planning:''}[status] || '');
const projectDate = value => value ? new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value)) : '—';
const workspaceName = project => DB.ws.find(workspace => workspace.id===project.workspace)?.name || (LIVE ? (activeWorkspace?.name || '') : 'My Creative Studio');
const persistProject = project => {
    if (project.id==='website') DB.website = project;
    else DB.proj = DB.proj.map(item => item.id===project.id ? project : item);
    save();
};
const memberFixtures = [
    ['MR','Mostafa Mohamed','mostafa','Owner','Full access',1],['AE','Alaa Essam','alaa','Member','Edit',5],
    ['AA','Ahd Ammar','ahd','Member','View',6],['ES','Eman Said','eman','Member','View',7]
].map(([i,n,email,wr,a,day]) => ({i,n,e:email+'@example.com',wr,a,d:'Nov '+day+', 2026'}));
DB.projectMembers ??= {};
DB.pm = LIVE ? (DB.projectMembers[currentProject.id] ??= []) : (DB.projectMembers[currentProject.id] ??= (currentProject.id==='website' || currentProject.id==='p1' ? memberFixtures : memberFixtures.slice(0,1)));
Object.assign(filterChoices, {
    'Status: All Projects':['Planning','In Progress','On Hold','Completed'],
    'Sort by: Last Updated':['Name A–Z'],
    'All Archived Dates':['November 2026'],
    'Archived By':['Mostafa Mohamed','Ahmed Reda'],
    'Recently Archived':['Oldest First'],
    'All Access Levels':['Full access','Edit','View']
});
