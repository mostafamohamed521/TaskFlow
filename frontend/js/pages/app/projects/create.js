const page = () => head([['Projects','index.html'],['All Projects','index.html'],['Create Project']],
    'Create Project','Start something great. Set up your new project.',btn('Back to Projects','index.html','','back'))+
    '<form id="project-create"><div class="split w148"><section class="card"><div class="grid g2"><div>'+
    fld('Project Name','project-name',LIVE?'':'Website Redesign',true,'text','tt')+'</div><div><label class="lb" for="project-workspace">Workspace <span class="rq">*</span></label>'+
    '<select required class="inp" id="project-workspace">'+DB.ws.filter(workspace=>!workspace.archived).map(workspace=>'<option value="'+esc(workspace.id)+'">'+esc(workspace.name)+'</option>').join('')+'</select></div></div>'+
    '<label class="lb" for="project-description">Description</label><textarea class="inp" id="project-description" rows="3">'+esc(LIVE?'':websiteProject.d)+'</textarea>'+
    '<p class="lb">Project Status</p>'+opts('status',[['Planning','Planning',''],['In Progress','In Progress',''],['On Hold','On Hold','']],'Planning')+
    '<div class="grid g2"><div>'+fld('Start Date','project-start',LIVE?'':websiteProject.sd,false,'date')+'</div><div>'+fld('Due Date','project-due',LIVE?'':websiteProject.dd,false,'date')+'</div></div>'+
    '<div class="grid g2"><div><p class="lb">Project Visibility</p>'+opts('visibility',[['Workspace members','Workspace members',''],['Private','Private project','']],'Workspace members')+
    '</div><div><p class="lb">Project Icon &amp; Color</p><div class="row"><span class="ico sq" id="form-project-icon">'+ic('monitor')+'</span>'+dots(COLORS[0])+'</div></div></div>'+
    '<details class="project-team-picker"><summary>'+ic('userplus')+' Team Members <span class="muted">(Optional)</span></summary>'+
    DB.members.filter(member=>!LIVE||member.id!==LIVE.userId).map(member=>'<label><input type="checkbox" name="member" value="'+esc(member.e)+'"> '+esc(member.n)+'</label>').join('')+'</details></section>'+
    '<div class="grid"><section class="card"><h2 class="sec">'+ic('eye')+'Live Project Preview</h2><div class="card prev"><span id="preview-project-icon" class="ico">'+ic('monitor')+
    '</span><div><div class="row"><h3 id="preview-project-name"></h3><span id="preview-project-status" class="pill"></span></div><span id="preview-project-workspace"></span></div></div>'+
    '<div class="project-preview-row">'+ic('cal')+'<span id="preview-project-date"></span></div><div class="project-preview-row">'+ic('users')+'<span id="preview-project-visibility"></span></div>'+
    '<div class="project-preview-row">'+ic('doc')+'<span id="preview-project-description"></span></div></section>'+
    '<section class="card"><h2 class="sec">'+ic('bolt')+'What’s Next?</h2>'+
    '<div class="project-preview-row">'+ic('check')+'<div><strong>Add tasks to your project</strong><br>Break down the work into clear, trackable tasks.</div></div>'+
    '<div class="project-preview-row">'+ic('users')+'<div><strong>Invite project members</strong><br>Collaborate with your team and assign tasks.</div></div></section></div></div>'+
    '<div class="info project-form-footer"><span class="row">'+ic('info')+'You can update project details later.</span><div class="row">'+btn('Cancel','index.html')+
    '<button class="btn pri" type="submit">'+ic('plus')+'Create Project</button></div></div></form>';

mountPage(page);
const form = document.getElementById('project-create');
const field = id => document.getElementById(id);
let projectColor = COLORS[0];
const readProject = () => ({
    name:field('project-name').value.trim(),workspace:field('project-workspace').value,d:field('project-description').value.trim(),
    st:form.querySelector('[name="status"]:checked').value,vis:form.querySelector('[name="visibility"]:checked').value,
    sd:field('project-start').value,dd:field('project-due').value,color:projectColor
});

function updatePreview() {
    const project = readProject();
    const text = {name:project.name || 'Untitled project',status:project.st,workspace:workspaceName(project),
        date:projectDate(project.sd)+' – '+projectDate(project.dd),visibility:project.vis==='Private'?'Private project':'Visible to workspace members',description:project.d};
    for (const [key,value] of Object.entries(text)) field('preview-project-'+key).textContent = value;
    form.querySelectorAll('.opt').forEach(option => option.classList.toggle('on',option.querySelector('input').checked));
    field('preview-project-icon').style.background = projectColor;
    field('form-project-icon').style.background = projectColor;
}
form.addEventListener('input',()=> {
    field('project-due').setCustomValidity('');
    field('project-name').setCustomValidity('');
    updatePreview();
});
form.addEventListener('click',event => {
    const swatch = event.target.closest('[data-color]');
    if (!swatch) return;
    projectColor = swatch.dataset.color;
    form.querySelectorAll('[data-color]').forEach(button => {
        button.classList.toggle('on',button===swatch);
        button.setAttribute('aria-pressed',button===swatch);
    });
    updatePreview();
});
form.addEventListener('submit',event => {
    event.preventDefault();
    const project = readProject();
    if (!project.name) {
        field('project-name').setCustomValidity('Enter a project name.');
        field('project-name').reportValidity();
        return;
    }
    if (project.sd && project.dd && project.dd<project.sd) {
        field('project-due').setCustomValidity('Due date cannot be before the start date.');
        field('project-due').reportValidity();
        return;
    }
    const emails = new FormData(form).getAll('member');
    if (LIVE) {
        const submit = form.querySelector('[type=submit]');
        submit.disabled = true;
        TF_LIVE.createProject(project.workspace, {name:project.name,description:project.d,status:project.st,visibility:project.vis,startDate:project.sd,dueDate:project.dd,
            memberIds:DB.members.filter(member => emails.includes(member.e)).map(member => member.id)})
            .then(created => go('overview.html?project='+encodeURIComponent(created.id)+'&workspace='+encodeURIComponent(created.workspaceId)))
            .catch(error => { submit.disabled = false; field('project-name').setCustomValidity(error.message); field('project-name').reportValidity(); });
        return;
    }
    const id = crypto.randomUUID();
    const members = [memberFixtures[0], ...DB.members.filter(member => member.r!=='Owner' && emails.includes(member.e))
        .map(member => ({...member,wr:member.r,a:'Edit',d:projectDate(new Date().toISOString())}))];
    DB.proj.push({...project,id,t:0,pr:0,m:members.map(member=>member.i),u:'Today',ico:'monitor'});
    DB.projectMembers[id] = members;
    save();
    go(projectURL('overview',id));
});
updatePreview();
