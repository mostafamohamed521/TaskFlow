// Page: workspaces/create
const TY=[['Personal','Personal','For your personal tasks and goals'],['Freelancer','Freelancer','For individual work and client projects'],['Team','Team','For a small team working together'],['Company','Company','For your organization and multiple teams']];
const page=()=>head([['Workspace','../workspaces/index.html'],['My Workspaces','../workspaces/index.html'],['Create Workspace']],'Create Workspace','Set up a space for your projects and team.')+
`<div class="grid side2"><div class="card"><h3 class="sec">${ic('layers')} Workspace Details</h3>${fld('Workspace Name','wn','Brightside Studio',true,'text','tt')}<div class="err" id="wne"></div>
<div class="lb">Workspace Type</div>${opts('wt',TY,'Freelancer')}<label class="lb" for="wd">Description</label><textarea class="inp" id="wd" rows="3">Creative projects, client work, and collaboration.</textarea>
<div class="lb">Workspace Icon</div><div class="row"><span class="ico sq">${ic('layers')}</span><span class="muted">PNG or JPG, max 2MB</span></div>
<div class="lb">Preferences (Optional)</div><div class="grid g2"><div><label for="tz" class="muted">Time Zone</label><select class="inp" id="tz"><option>Africa/Cairo</option><option>UTC</option></select></div><div><label for="cu" class="muted">Currency</label><select class="inp" id="cu"><option>EGP (Egyptian Pound)</option><option>USD (US Dollar)</option></select></div></div></div>
<div class="card"><h3 class="sec">${ic('eye')} Workspace Preview</h3><div class="card prev" style="padding:22px"><span class="ico" style="width:92px;height:92px;border-radius:22px">${ic('layers')}</span><div><h3 id="pn" style="margin:0 0 6px;font-size:30px;font-weight:800"></h3><span class="pill" id="pt">Freelancer</span><p id="pd" class="muted"></p></div></div>
<h3 class="sec" style="margin-top:18px">${ic('tgt')}What Happens Next?</h3><div class="row" style="margin-top:10px"><span class="ico l" style="width:62px;height:62px">${ic('userplus')}</span><div><b style="font-size:20px">Invite Team</b><div class="muted">Add team members or collaborators to your workspace.</div></div></div><div class="row" style="margin-top:14px"><span class="ico o" style="width:62px;height:62px">${ic('play')}</span><div><b style="font-size:20px">Start Working</b><div class="muted">Create projects, add tasks, and organize your work right away.</div></div></div></div></div>
<div class="info" style="justify-content:space-between"><span>${ic('info')} You can update these details later.</span><span class="row"><a class="btn" href="../workspaces/index.html">Cancel</a><button class="btn pri" id="go">${ic('plus')}Create Workspace</button></span></div>`;
mountPage(page);
const $=id=>document.getElementById(id);
const sync=()=>{$('pn').textContent=$('wn').value.trim()||'Your workspace name';$('pd').textContent=$('wd').value;$('pt').textContent=document.querySelector('input[name=wt]:checked').value;};
sync();
document.addEventListener('input',e=>{if(['wn','wd'].includes(e.target.id))sync()});
document.addEventListener('change',e=>{if(e.target.name==='wt'){document.querySelectorAll('.opt').forEach(o=>o.classList.toggle('on',o.querySelector('input').checked));sync()}});
document.addEventListener('click',e=>{if(!e.target.closest('#go'))return;
 const n=$('wn').value.trim();if(!n){$('wne').textContent='Workspace name is required.';$('wn').setAttribute('aria-invalid','true');$('wn').focus();return}
 if(DB.ws.some(w=>w.name.toLowerCase()===n.toLowerCase())){$('wne').textContent='A workspace with this name already exists.';return}
 DB.ws.push({id:'ws'+Date.now(),name:n,type:document.querySelector('input[name=wt]:checked').value,role:'Owner',desc:$('wd').value.trim()||'New workspace.',upd:'Just now',ico:'layers',members:1,projects:0});
 save();go('../workspaces/index.html');});
