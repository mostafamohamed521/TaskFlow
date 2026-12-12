const workspaces = () => DB.ws.filter(workspace=>!workspace.archived);
const liveProgress = workspace => {
    if (!LIVE || workspace.id!==activeWorkspace?.id || !DB.proj.length) return null;
    return Math.round(DB.proj.reduce((sum,project)=>sum+project.pr,0)/DB.proj.length);
};
const workspaceProgress = {ws1:80,ws2:62,ws3:47};
const activity = [
    ['layers','l','Project created','A new project “Landing Redesign” was created in My Creative Studio.','2h ago'],
    ['userplus','b','Member invited','A workspace invitation was sent to Northstar Studio.','5h ago'],
    ['gear','o','Workspace updated','My Creative Studio settings were updated.','1d ago']
];
const workspaceCard = workspace => {
    const progress = LIVE ? liveProgress(workspace) : (workspaceProgress[workspace.id] || 0);
    const href = 'overview.html?workspace='+encodeURIComponent(workspace.id);
    return '<article class="card ws workspace-overview-card '+(workspace.id===activeWorkspace?.id?'first':'')+'"><div class="workspace-overview-summary row"><span class="ico l">'+
        (workspace.iconImage && /^data:image\/(png|jpeg);base64,/.test(workspace.iconImage)?'<img src="'+esc(workspace.iconImage)+'" alt="">':ic('layers'))+
        '</span><div><h3>'+esc(workspace.name)+'</h3><div class="row">'+pill(esc(workspace.type))+pill(ic(workspace.role==='Owner'?'crown':'user')+esc(workspace.role),workspace.role==='Owner'?'o':'b')+
        '</div><p class="desc">'+esc(workspace.desc)+'</p></div></div>'+(progress===null?'':'<div class="workspace-overview-progress"><div class="row sp"><span>Project Progress</span><b>'+
        progress+'%</b></div>'+bar(progress)+'</div>')+'<footer class="workspace-overview-footer row"><span class="row">'+ic('folder')+workspace.projects+' Projects</span><span class="row">'+
        ic('users')+workspace.members+(workspace.members===1?' Member':' Members')+'</span><span class="row">'+ic('cal')+'Updated '+esc(workspace.upd)+'</span>'+
        btn('Open Workspace',href,'pri sm','arrow')+'</footer></article>';
};
const page = () => {
    const list = workspaces();
    const owned = list.filter(workspace=>workspace.role==='Owner').length;
    return '<header class="workspace-overview-intro"><h2>Overview</h2><p class="sub">Here’s a quick look at your work, progress, and what needs your attention.</p></header>'+
        head([['Projects','../projects/index.html'],['My Workspaces']],'My Workspaces','Manage the spaces where your teams and projects come together.',
            btn('Create Workspace','create.html','pri','plus'))+
        '<div class="stats workspace-overview-stats">'+stat(list.length,'Total Workspaces','layers')+stat(owned,'Owned','crown','o')+
        stat(list.length-owned,'Member Of','users')+stat(list.reduce((total,workspace)=>total+workspace.projects,0),'Active Projects','folder','o')+'</div>'+
        '<h2 class="sec">Your Workspaces</h2>'+tools2('Search workspaces…',['All Workspaces','Recently Updated'])+
        '<div class="workspace-overview-layout"><div class="grid workspace-overview-items">'+list.map(workspaceCard).join('')+
        '</div><aside class="card"><h2 class="sec">'+ic('pulse')+'Recent Workspace Activity</h2>'+
        (LIVE?LIVE.activity:activity).map(([icon,tone,title,description,time])=>'<div class="workspace-activity-row row"><span class="ico sq '+tone+'">'+ic(icon)+'</span><div><strong>'+
            title+'</strong><p>'+description+'</p></div><time>'+time+'</time></div>').join('')+
        '<a class="btn" href="overview.html?workspace='+encodeURIComponent(activeWorkspace?.id||'ws1')+'">View All Activity '+ic('arrow')+'</a></aside></div>';
};
mountPage(page);
