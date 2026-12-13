const projectList = () => DB.proj.filter(project => !project.archived);
const projectCard = project => '<article class="card proj"><div class="project-card-heading"><span class="ico '+esc(project.tone||'l')+'">'+ic(project.ico||'monitor')+
    '</span><div><div class="row"><h3>'+esc(project.name)+'</h3>'+pill(esc(project.st),projectTone(project.st))+
    '</div><p>'+esc(project.d)+'</p></div>'+btn('View Project',projectURL('overview',project.id),'sm','arrow')+'</div>'+
    '<div class="row project-card-meta">'+ic('cal')+esc(project.t||0)+' Tasks <span class="vdiv"></span>'+ic('users')+
    esc(project.m?.length||0)+' Members <span class="stack">'+(project.m||[]).map(initials=>av(initials)).join('')+'</span></div>'+
    '<div class="row project-card-progress">'+bar(project.pr||0)+'<b>'+esc(project.pr||0)+'%</b><span class="vdiv"></span>'+
    '<span class="row">'+ic('cal')+'Last Updated: '+esc(project.u||'Today')+'</span></div></article>';
const page = () => {
    const projects = projectList();
    const count = status => projects.filter(project => project.st===status).length;
    return head([['Projects','index.html'],['All Projects']],'All Projects','Organize and manage all projects in your workspace.',
        btn('Archived Projects','archived.html','','box')+btn('Create Project','create.html','pri','plus'))+
        '<div class="card banner"><span class="ico">'+ic('layers')+'</span><div><div class="row"><h3>'+esc(LIVE?(activeWorkspace?.name||''):workspaceName({workspace:'ws1'}))+
        '</h3>'+pill(projects.length+' active projects')+'</div><div>'+esc(LIVE?(activeWorkspace?.desc||''):'Personal space for client work and creative projects.')+'</div></div></div>'+
        '<div class="stats">'+stat(projects.length,'Total Projects','folder')+stat(count('In Progress'),'In Progress','play','o')+
        stat(count('Completed'),'Completed','ok')+stat(count('On Hold'),'On Hold','pause','o')+'</div>'+
        tools2('Search projects by name…',['Status: All Projects','Sort by: Last Updated'])+
        '<div class="grid g2 project-cards">'+projects.map(projectCard).join('')+
        '<a class="card project-create-tile" href="create.html">'+ic('plus')+'<strong>Create New Project</strong><span>Start a new project from scratch and add your team, tasks, and timeline.</span></a></div>';
};
mountPage(page);
