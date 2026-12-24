// Page: Project Settings
const S={...currentProject,desc:currentProject.d,sd:currentProject.sd||'',dd:currentProject.dd||'',pr:currentProject.priority||'Medium',vis:currentProject.vis||'Workspace members',color:currentProject.color||COLORS[0]};
const page=()=>head([['Projects','../projects/index.html'],['All Projects','../projects/index.html'],[S.name,projectURL('overview')],['Project Settings']],'Project Settings','Manage project details, visibility, and team access.',btn('Back to Project',projectURL('overview'),'','back')+`<button class="btn pri" id="sv">${ic('doc')}Save Changes</button>`)+
`<div class="split w14"><div class="grid"><div class="card"><h3 class="sec">${ic('gear')}General Information</h3>${fld('Project Name','pn','',true,'text','tt')}<div class="err" id="pne"></div><label class="lb" for="pd">Description</label><textarea class="inp" id="pd" rows="2"></textarea>
<div class="grid gfit" style="gap:12px"><div><label class="lb" for="st">Project Status</label><select class="inp" id="st"><option>Planning</option><option>In Progress</option><option>On Hold</option><option>Completed</option>${LIVE?'<option>Cancelled</option>':''}</select></div><div>${fld('Start Date','sd','',false,'date')}</div><div>${fld('Due Date','dd','',false,'date')}</div><div><label class="lb" for="pr">Priority</label><select class="inp" id="pr"><option>Low</option><option>Medium</option><option>High</option>${LIVE?'<option>Urgent</option>':''}</select></div></div><div class="err" id="dde"></div></div>
<div class="card"><h3 class="sec">${ic('lock')}Project Visibility</h3>${opts('vis',[['Workspace members','Workspace Members','Visible to all members in '+workspaceName(currentProject)+'.'],['Private','Private','Only invited members can access this project.']],S.vis)}</div>
<div class="card"><h3 class="sec">${ic('gear')}Project Appearance</h3><div class="muted" style="margin-bottom:10px">Customize the project icon and color to easily identify it.</div><div class="row"><span class="ico l" style="width:64px;height:64px">${ic('monitor')}</span><span class="vdiv" style="height:44px"></span>${dots(S.color)}</div></div></div>
<div class="grid"><div class="card"><h3 class="sec">${ic('doc')}Project Summary</h3><div class="card prev"><span class="ico">${ic('monitor')}</span><div style="flex:1"><div class="row sp"><h3 style="margin:0;font-size:23px" id="sn"></h3><span class="pill b" id="ss"></span></div><div class="muted">${ic('layers')} ${esc(workspaceName(currentProject))}</div></div></div><div class="row" style="gap:18px;font-size:17px"><span>${ic('cal')} ${currentProject.t||0} Tasks</span><span class="vdiv" style="height:26px"></span><span>${ic('users')} ${DB.pm.length} Project Members</span></div><div class="row" style="margin-top:12px">${bar(currentProject.pr||0)}<span class="pill" style="font-weight:700">${currentProject.pr||0}%</span></div></div>
<div class="card">${secT('users',`Project Members (${DB.pm.length})`,`<a class="btn sm" href="${projectURL('members')}">${ic('users')}Manage Members</a>`)}<div class="row" style="gap:14px;flex-wrap:wrap">${DB.pm.map(m=>`<span class="row" style="gap:8px">${av(m.i,'lg')}<span style="font-size:15px;max-width:70px;line-height:1.2">${esc(m.n)}</span></span>`).join('')}</div></div>
<div class="card danger"><h3 class="sec" style="color:#b91c1c">${ic('info')}Danger Zone</h3><div class="card row sp" style="padding:12px 16px"><span class="ico sq o">${ic('box')}</span><span style="flex:1"><b>Archive Project</b><br><span class="muted" style="font-size:14px">Move this project to the archive. It will be hidden from active projects but can be restored later.</span></span><button class="btn dng sm" id="ar">Archive</button></div></div></div></div>
<div class="info" style="justify-content:space-between"><span id="msg">${ic('info')} Only authorized workspace members can manage project settings.</span><span class="row"><a class="btn sm" href="${projectURL('overview')}">Cancel</a><button class="btn pri sm" id="sv2">${ic('doc')}Save Changes</button></span></div>`;
mountPage(page);
const $=id=>document.getElementById(id);
const fill=()=>{$('pn').value=S.name;$('pd').value=S.desc;$('st').value=S.st;$('pr').value=S.pr;$('sd').value=S.sd;$('dd').value=S.dd;$('sn').textContent=S.name;$('ss').textContent=S.st};fill();
document.addEventListener('change',e=>{if(e.target.type==='radio')document.querySelectorAll('.opt').forEach(o=>o.classList.toggle('on',o.querySelector('input').checked))});
let color=S.color;
document.addEventListener('click',e=>{
 const d=e.target.closest('[data-color]');if(d){color=d.dataset.color;document.querySelectorAll('.dot').forEach(x=>x.classList.toggle('on',x===d))}
 if(e.target.closest('#sv,#sv2')){const n=$('pn').value.trim();$('pne').textContent='';$('dde').textContent='';
  if(!n){$('pne').textContent='Project name is required.';$('pn').focus();return}
  if($('dd').value && $('sd').value && $('dd').value<$('sd').value){$('dde').textContent='Due date cannot be before the start date.';return}
  Object.assign(S,{name:n,desc:$('pd').value.trim(),st:$('st').value,pr:$('pr').value,sd:$('sd').value,dd:$('dd').value,vis:document.querySelector('input[name=vis]:checked').value,color});
  if(LIVE){const b=e.target.closest('#sv,#sv2');b.disabled=true;
   TF_LIVE.updateProject(S.id,{name:n,description:S.desc,status:S.st,priority:S.pr,visibility:S.vis,startDate:S.sd,dueDate:S.dd})
    .then(()=>{$('sn').textContent=n;$('ss').textContent=S.st;$('msg').textContent='Project settings saved.';$('msg').className='ok'})
    .catch(err=>liveError(err)).finally(()=>{b.disabled=false});return}
  persistProject({...currentProject,...S,d:S.desc,priority:S.pr,pr:currentProject.pr});$('sn').textContent=n;$('ss').textContent=S.st;$('msg').textContent='Project settings saved.';$('msg').className='ok'}
 if(e.target.closest('#ar')){
  tfAsk({title:'Archive this project?',body:'It leaves your active list and can be restored later.',confirmText:'Archive',danger:true}).then(ok=>{if(!ok)return;
  if(LIVE){TF_LIVE.archiveProject(S.id).then(()=>go('../projects/archived.html')).catch(err=>liveError(err));return}
  DB.arch.push({id:S.id,n:S.name,d:S.desc,on:'Today',by:'Mostafa Mohamed',t:currentProject.t,project:currentProject});persistProject({...currentProject,archived:true});go('../projects/archived.html')})}});
const tfAsk=o=>window.tfConfirm?window.tfConfirm(o):Promise.resolve(window.confirm(o.body||o.title));

