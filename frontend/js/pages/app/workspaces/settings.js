// Page: workspaces/settings
const W=activeWorkspace;
const page=()=>head([['Workspace','../workspaces/index.html'],['My Workspaces','../workspaces/index.html'],[W.name,'../workspaces/overview.html'+location.search],['Workspace Settings']],'Workspace Settings','Manage your workspace details, preferences, and access.',btn('Back to Overview','../workspaces/overview.html','','back')+`<button class="btn pri" id="sv">${ic('check')}Save Changes</button>`)+
`<div class="grid side2"><div class="grid"><div class="card"><h3 class="sec">${ic('gear')} General Information</h3>${fld('Workspace Name','wn','',true)}<div class="err" id="wne"></div>
<label class="lb" for="wd">Description</label><textarea class="inp" id="wd" rows="3"></textarea>
<div class="grid g2"><div><label class="lb" for="wt">Workspace Type</label><select class="inp" id="wt">${['Personal','Freelancer','Team','Company'].map(t=>`<option>${t}</option>`).join('')}</select></div><div><div class="lb">Workspace Icon</div><div class="row"><span class="ico sq" data-icon-preview>${ic('layers')}</span><label class="btn sm" for="workspace-icon">Change Icon</label><input class="tf-visually-hidden" id="workspace-icon" type="file" accept="image/png,image/jpeg" aria-describedby="workspace-icon-hint"><span class="muted" id="workspace-icon-hint">PNG or JPG, max 2MB.</span></div></div></div>
${fld('Workspace URL (Slug)','ws','my-creative-studio')}</div>
<div class="card"><h3 class="sec">${ic('gear')} Workspace Preferences</h3><div class="grid gfit" style="gap:12px"><div><label class="lb" for="tz">Time Zone</label><select class="inp" id="tz"><option>Africa/Cairo</option><option>UTC</option></select></div><div><label class="lb" for="cu">Currency</label><select class="inp" id="cu"><option>EGP (Egyptian Pound)</option><option>USD (US Dollar)</option></select></div>${LIVE?'':'<div><label class="lb" for="dv">Default Project Visibility</label><select class="inp" id="dv"><option>Visible to Workspace Members</option><option>Private</option></select></div>'}</div></div></div>
<div class="grid"><div class="card"><h3 class="sec">${ic('info')} Workspace Overview</h3><div class="card prev"><span class="ico" data-icon-preview>${ic('layers')}</span><div><h3 style="margin:0" id="on"></h3><span class="pill" id="ot"></span></div></div><div class="row sp"><span>${ic('folder')} ${DB.proj.length} Projects</span><span>${ic('users')} ${LIVE?DB.members.length:1} ${(LIVE?DB.members.length:1)===1?'Member':'Members'}</span>${pill(LIVE?esc(W.role):'Owner')}</div></div>
<div class="card"><h3 class="sec">${ic('users')} Workspace Management</h3><a class="row sp" href="../workspaces/members.html" style="padding:10px 0"><span><b>Manage Members</b><br><span class="muted">Add, remove, or change member roles.</span></span>${ic('arrow')}</a><a class="row sp" href="../workspaces/invitations.html" style="padding:10px 0"><span><b>Invitations</b><br><span class="muted">Send, view, or cancel workspace invitations.</span></span>${ic('arrow')}</a></div>
<div class="card danger"><h3 class="sec" style="color:#b91c1c">${ic('info')} Danger Zone</h3><div class="row sp"><span><b>Archive Workspace</b><br><span class="muted">Archive this workspace to stop active work while keeping all your data and projects safe.</span></span><button class="btn dng" id="ar">Archive</button></div></div></div></div>
<div class="info" style="justify-content:space-between"><span id="msg">${ic('info')} Changes will update your workspace immediately.</span><span class="row"><a class="btn sm" href="../workspaces/overview.html">Cancel</a><button class="btn pri sm" id="sv2">${ic('doc')}Save Changes</button></span></div>`;
mountPage(page);
const $=id=>document.getElementById(id);
showWorkspaceIcon(W.iconImage);
$('wn').value=W.name;$('wd').value=W.desc;$('wt').value=W.type;$('ws').readOnly=true;$('ws').value=W.name.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');if(W.timeZone&&![...$('tz').options].some(o=>o.value===W.timeZone))$('tz').add(new Option(W.timeZone));
$('tz').value=W.timeZone||'Africa/Cairo';
$('cu').value=([...$('cu').options].find(o=>o.value.startsWith(String(W.currency||'EGP').slice(0,3)))||$('cu').options[0]).value;
if($('dv'))$('dv').value=W.visibility||'Visible to Workspace Members';
if(LIVE)$('ws').value=W.slug||'';$('on').textContent=W.name;$('ot').textContent=W.type;
document.addEventListener('click',e=>{
 if(e.target.closest('#sv,#sv2')){const n=$('wn').value.trim();if(!n){$('wne').textContent='Workspace name is required.';$('wn').focus();return}
  if(LIVE){const b=e.target.closest('#sv,#sv2');b.disabled=true;$('wne').textContent='';
   TF_LIVE.updateWorkspace(W.id,{name:n,description:$('wd').value.trim(),type:$('wt').value,timeZone:$('tz').value,currency:$('cu').value.slice(0,3),iconDataUrl:$('workspace-icon').dataset.image})
    .then(w=>{Object.assign(W,{name:w.name,desc:w.description??'',type:w.type,timeZone:w.timeZone,currency:w.currency,upd:'Just now'});$('on').textContent=W.name;$('ot').textContent=W.type;$('msg').textContent='Workspace saved.';$('msg').className='ok'})
    .catch(err=>liveError(err,$('wne'))).finally(()=>{b.disabled=false});return}
  W.name=n;W.desc=$('wd').value.trim();W.type=$('wt').value;W.upd='Just now';W.timeZone=$('tz').value;W.currency=$('cu').value;W.visibility=$('dv').value;W.iconImage=$('workspace-icon').dataset.image||W.iconImage;save();$('on').textContent=n;$('ot').textContent=W.type;$('wne').textContent='';$('msg').textContent='Workspace saved.';$('msg').className='ok'}
 if(e.target.closest('#ar')){
  tfAsk({title:'Archive this workspace?',body:'Its data and projects are kept, and you can restore it later.',confirmText:'Archive',danger:true}).then(ok=>{if(!ok)return;
  if(LIVE){TF_LIVE.archiveWorkspace(W.id).then(()=>go('../workspaces/index.html')).catch(err=>liveError(err,$('wne')));return}
  W.archived=true;save();go('../workspaces/index.html')})}});
const tfAsk=o=>window.tfConfirm?window.tfConfirm(o):Promise.resolve(window.confirm(o.body||o.title));

