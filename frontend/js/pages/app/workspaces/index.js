// Page: My Workspaces
const WS_STYLE={ws1:['layers','','first'],ws2:['spark','o',''],ws3:['code','l',''],ws4:['cal','o','']};
const TYPE_PILL={Freelancer:'',Team:'b',Personal:''};
const ROLE_PILL={Owner:['','crown'],Admin:['o','shield'],Member:['b','user'],Viewer:['p','eye']};
const wsList=()=>DB.ws.filter(w=>!w.archived);
const page=()=>head([['Workspace','../workspaces/index.html'],['My Workspaces']],'My Workspaces','Manage the spaces where your teams and projects come together.',btn('Create Workspace','../workspaces/create.html','pri','plus'))+
`<div class="stats">${stat(wsList().length,'Total Workspaces','layers','l','+100%')}${stat(3,'Active Workspaces','play','l','+50%')}${stat(12,'Members','users','o','+20%')}${stat(16,'Projects','folder','o','+33%')}</div>`+
tools2('Search workspaces...',['All Workspaces','Recently Updated'])+
`<div class="grid g2" style="gap:18px 21px">${wsList().map(w=>{const s=WS_STYLE[w.id]||['layers','l',''],rp=ROLE_PILL[w.role]||['',''],pj=w.projects??5,mb=w.members??1;
return `<div class="card ws ${s[2]}"><div class="row" style="align-items:flex-start;gap:18px"><span class="ico ${s[1]}" style="width:72px;height:72px;${w.id==='ws4'?'background:linear-gradient(135deg,#d9a35a,#b97a30);color:#fff':w.id==='ws2'?'background:linear-gradient(135deg,#e07a50,#c0603a);color:#fff':w.id==='ws3'?'background:linear-gradient(135deg,#58a02e,#3d7f22);color:#fff':''}">${ic(s[0])}</span>
<div style="flex:1;min-width:0"><div class="row sp"><h3>${esc(w.name)}</h3><span class="muted row" style="gap:6px;font-size:15px;white-space:nowrap">${ic('clock')}Updated ${w.upd}</span></div>
<div class="row" style="gap:10px">${pill(w.type,TYPE_PILL[w.type])}${pill(`${ic(rp[1])}${w.role}`,rp[0])}</div><p class="desc">${esc(w.desc)}</p></div></div>
<div class="ft"><span>${ic('folder')}${pj} Projects<i class="sepv"></i>${ic('user')}${mb} ${mb===1?'Member':'Members'}</span><a class="btn pri sm" href="../workspaces/overview.html">Open Workspace ${ic('arrow')}</a></div></div>`}).join('')}</div>`+
info('A workspace is a dedicated space for your projects, team, and related resources.');
mountPage(page);
