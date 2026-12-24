import { getSession, restoreSession, signOut } from "../../services/auth-service.js";
import { isApiMode } from "../../api/client.js";
import { confirmDialog } from "../../modules/modal-manager.js";
import * as live from "../../services/api/clients-live.js";
import { projects as demoProjects, clients as demoClients, deliverables as demoDeliverables, requests as demoRequests, milestones as demoMilestones, activity as demoActivity } from "./workflow-data.js";
import { showToast } from "../../modules/toast-manager.js";

const apiMode=isApiMode();
const root=document.querySelector("[data-clients-root]");
const portal=document.body.hasAttribute("data-portal");
try{await restoreSession();}catch{/* API unreachable: use the cache */}
const session=getSession();
const auth=new URL("../../../pages/auth/",import.meta.url).href;
const portalLogin=new URL("../../../pages/client-portal/login.html",import.meta.url).href;
/* Clean-URL servers (e.g. `serve`) drop "index.html" and the trailing slash, which breaks every relative link.
   A bare directory path is restored to its directory form so links resolve inside the right folder. */
{
    const last=location.pathname.split("/").pop();
    const pages=["activity","change-request","change-requests","create","deliverable","deliverables","details","edit","invite","milestones","project","review","reviews","submit","versions","login"];
    if(last&&!last.includes(".")&&!pages.includes(last)){
        location.replace(`${location.pathname}/${location.search}${location.hash}`);
    }
}
const route=location.pathname.split("/").pop().replace(/\.html$/,"")||"index";
const args=new URLSearchParams(location.search);
const key="taskflow.clients.workflow.v1";
let projects=apiMode?live.projects:demoProjects;
let data;
if(apiMode){
    data=live.data;
}else{
    try {data=JSON.parse(localStorage.getItem(key))||{clients:demoClients,deliverables:demoDeliverables,requests:demoRequests,activity:demoActivity};}
    catch {data={clients:demoClients,deliverables:demoDeliverables,requests:demoRequests,activity:demoActivity};}
}
const save=()=>apiMode?undefined:localStorage.setItem(key,JSON.stringify(data));
const milestonesFor=id=>apiMode?(live.milestones.get(id)??[]):(id===0?demoMilestones:[]);
const e=(s="")=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const url=(p,q={})=>`${p}.html${Object.keys(q).length?"?"+new URLSearchParams(q):""}`;
const link=(s,p,q={},primary=false)=>`<a class="cw-button ${primary?"primary":""}" href="${e(url(p,q))}">${e(s)}</a>`;
const activeAction=a=>a.startsWith("tab:")&&a===`tab:${tab}` || a.startsWith("status:")&&a===`status:${filters.status??(route==="reviews"?"Awaiting Review":"")}`;
const button=(s,a,primary=false)=>`<button class="cw-button ${primary?"primary":""}" data-action="${e(a)}" ${a.startsWith("tab:")||a.startsWith("status:")?`aria-pressed="${activeAction(a)}"`:""} type="button">${e(s)}</button>`;
const badge=s=>`<span class="cw-badge" data-tone="${e(s)}">${e(s)}</span>`;
const sub=(s,d)=>`<strong>${e(s)}</strong><small>${e(d)}</small>`;
const glyphs = {
    "⌂":'<path d="m3 11 9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
    "▱":'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    "▧":'<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
    "✓":'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    "♙":'<circle cx="8" cy="7" r="3"/><path d="M2 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m1-16a3 3 0 1 1 0 6m2 3a5 5 0 0 1 5 5v2"/>',
    "✉":'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    "◷":'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    "↻":'<path d="M20 5v5h-5m5-1a8 8 0 1 0 1 6"/>',
    "↔":'<path d="M2 7h19m-4-4 4 4-4 4m5 6H3m4-4-4 4 4 4"/>',
    "▤":'<path d="M5 3h9l5 5v13H5zm9 0v6h5M8 13h8m-8 4h7"/>',
    "⌁":'<path d="M2 12h4l3-8 4 16 3-8h6"/>'
};
const glyph = s=>glyphs[s]?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[s]}</svg>`:s;
const ico=(s)=>`<span class="cw-icon" aria-hidden="true">${glyph(s)}</span>`;
const title=(s,d,actions="",trail="")=>`<nav class="cw-crumb" aria-label="Breadcrumb">${link(portal?"Client Portal":"Clients","index")} ${trail} <strong>${e(s)}</strong></nav><header class="cw-heading"><div><h1>${e(s)}</h1><p>${e(d)}</p></div><div class="cw-actions">${actions}</div></header>`;
const card=(s,body,actions="")=>`<section class="cw-card">${s?`<header><h2>${e(s)}</h2>${actions}</header>`:""}${body}</section>`;
const cols=(a,b,cl="")=>`<div class="cw-cols ${cl}"><div class="cw-stack">${a}</div><div class="cw-stack">${b}</div></div>`;
const table=(head,rows)=>`<div class="cw-table"><table><thead><tr>${head.map(s=>`<th>${e(s)}</th>`).join("")}</tr></thead><tbody>${rows.map(c=>`<tr>${c.map(s=>`<td>${s}</td>`).join("")}</tr>`).join("")||`<tr><td colspan="${head.length}">No results found.</td></tr>`}</tbody></table></div>`;
const stat=(s,n,i,tone="")=>`<div class="cw-stat ${tone}">${ico(i)}<div><strong>${n}</strong><small>${e(s)}</small></div></div>`;
const stats=(...items)=>`<div class="cw-stats">${items.join("")}</div>`;
const pairs=items=>`<dl class="cw-pairs">${items.map(([s,v])=>`<div><dt>${e(s)}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const bar=n=>`<span class="cw-bar" title="${n}%"><i style="width:${n}%"></i></span>`;
const timeline=items=>`<ol class="cw-timeline">${items.map(([s,d,date,href])=>`<li><div>${href?`<a href="${e(href)}">${sub(s,d)}</a>`:sub(s,d)}</div><time>${e(date)}</time></li>`).join("")||"<li>No activity yet.</li>"}</ol>`;
const select=(n,s,items)=>`<select name="${n}" aria-label="${e(s)}">${s?`<option value="">${e(s)}</option>`:""}${items.map(x=>{const [v,l]=Array.isArray(x)?x:[x,x];return `<option value="${e(v)}">${e(l)}</option>`;}).join("")}</select>`;
const search=s=>`<input name="q" type="search" placeholder="${e(s)}" aria-label="${e(s)}">`;
const field=(s,html)=>`<label class="cw-field"><strong>${e(s)}</strong>${html}</label>`;
const input=(n,v="",type="text",required=false)=>`<input type="${type}" name="${n}" value="${e(v)}" ${required?"required":""}>`;
const textarea=(n,v="",placeholder="",max=1000)=>`<textarea name="${n}" aria-label="${e(placeholder||n)}" placeholder="${e(placeholder)}" maxlength="${max}" required>${e(v)}</textarea>`;
const filters={};
if(args.has("project")&&["activity","change-requests"].includes(route))filters.project=args.get("project");
const filter=(...items)=>`<div class="cw-filter" data-filters>${items.join("")}${button("↻ Reset Filters","reset")}</div>`;
const contains=(...s)=>s.join(" ").toLowerCase().includes((filters.q||"").trim().toLowerCase());
const match=(k,v)=>!filters[k]||filters[k]===String(v);
const pick=(items,p)=>items.find(x=>String(x.id)===args.get(p))||items[0]||null;
const client=()=>pick(data.clients,"client");
const all=()=>data.deliverables.filter(x=>!portal||current(x));
const item=()=>pick(all(),"item");
const request=()=>pick(data.requests,"request");
const current=d=>d?.versions.find(v=>!portal||v.status!=="Draft");
const visible=d=>(d?.versions??[]).filter(v=>!portal||v.status!=="Draft");
const version=d=>visible(d).find(v=>String(v.number)===args.get("version"))||current(d);
const project=()=>projects.length?(projects[Number(args.get("project"))] ? Number(args.get("project")) : 0):-1;
const pc=()=>projects.map((p,id)=>[id,p.name]);
const pName=id=>projects[id]?.name||"No Project";
const statuses=["Awaiting Review","Approved","Changes Requested"];
const reqStatuses=["Open","In Progress","Resolved","Closed"];
const initials=s=>s.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
const date=()=>new Date().toLocaleDateString("en-US",{year:"numeric",month:"short",day:"numeric"});
const go=(p,q)=>location.href=url(p,q);
const projectLinks=[["Overview","project"],["Deliverables","deliverables"],["Milestones","milestones"],["Reviews","reviews"],["Change Requests","change-requests"],["Activity","activity"]];
const tabs=(items,sel)=>`<nav class="cw-tabs">${items.map(([s,p,q])=>`<a class="${p===sel?"active":""}" href="${e(url(p,q))}">${e(s)}</a>`).join("")}</nav>`;
const pTabs=id=>tabs(projectLinks.map(([s,p])=>[s,p,{project:id}]),route);
let selected=null, tab=route==="versions"?"Overview":route==="deliverable"?"Comments":route==="details"?"Deliverables":"", modal="", files=[];
function projectBanner(id,extra="") {
    const p=projects[id];
    if(!p)return `<section class="cw-banner">${ico("▱")}<div>${sub("No projects yet","Create or share a project to manage deliverables and milestones.")}</div></section>`;
    return `<section class="cw-banner">${ico("▱")}<div>${sub(p.name,p.description)}</div>${badge(p.progress===100?"Completed":"In Progress")}<div><small>Project Progress</small><strong>${p.progress}%</strong> ${bar(p.progress)}</div><div>${sub(p.start||"—","Start Date")}</div><div>${sub(p.due||"—","Due Date")}</div>${extra}</section>`;
}
function clientList(){
    const list=data.clients.filter(c=>contains(c.name,c.company,c.email)&&match("status",c.status)&&(apiMode||match("type",c.type))&&(!filters.project||c.projects.includes(Number(filters.project))));
    const typeSelect=apiMode?"":select("type","Relationship: All Types",["Corporate Client","Individual"]);
    return title("Clients List","Manage your workspace clients and their related projects.",button("↓ Export","export")+link("+ Add Client","create",{},true))+
        stats(stat("Total Clients",data.clients.length,"♙"),stat("Active Clients",data.clients.filter(c=>c.status==="Active").length,"✓"),stat("Pending Invitations",data.clients.filter(c=>c.status==="Invited").length,"✉","amber"))+
        filter(search("Search clients by name, company..."),select("status","Status: All Statuses",["Active","Invited","Archived"]),typeSelect,select("project","Linked Project: All",pc()))+
        card("",table(["Client / Company","Contact","Linked Projects","Status","Created At","Last Activity","Actions"],list.map(c=>[
            `<a class="cw-line" href="${url("details",{client:c.id})}">${ico(e(initials(c.name)))}<span>${sub(c.name,c.company)}</span></a>`,
            `<a href="mailto:${e(c.email)}">${e(c.email)}</a><small>${e(c.phone)}</small>`,
            link(`▱ ${c.projects.length} Projects`,"details",{client:c.id}),badge(c.status),e(c.created),e(c.activity),
            `<div class="cw-actions">${link("View","details",{client:c.id})}${link("Invite","invite",{client:c.id})}${link("Edit","edit",{client:c.id})}</div>`
        ]))+`<footer class="cw-footer">Showing ${list.length} of ${data.clients.length} clients</footer>`);
}
function clientDetails(){
    const c=client();
    if(!c)return title("Client Details","No clients found yet.",link("+ Add Client","create",{},true))+card("No Clients",`<p>Create your first client contact to share deliverables and manage portal access.</p>`);
    const linkedRows=c.projects.filter(i=>projects[i]).map(i=>[sub(projects[i].name,projects[i].description),badge(projects[i].progress===100?"Completed":"In Progress"),e(projects[i].lead),e(c.created),link("Open Project","project",{project:i})]);
    return title("Client Details","View client information, linked projects, deliverables and activity.")+
    `<section class="cw-banner">${ico(e(initials(c.name)))}<div>${sub(c.name,c.type)}</div>${badge(c.status)}<span class="cw-spacer"></span>${link("Edit Client","edit",{client:c.id})}${link("Invite to Portal","invite",{client:c.id},true)}</section>`+
    cols(card("Contact Information",pairs([["Company",e(c.company)],["Contact Person",e(c.contact)],["Email",e(c.email)],["Phone",e(c.phone)],["Job Title",e(c.role)]]))+card("Notes (internal)",`<p class="cw-note">${e(c.notes||"No notes yet.")}</p>`),
        card("Portal Access",`${badge(c.portalUsers?"Active":c.invitation?"Invited":"Not Invited")} <span>Portal access is limited to shared projects.</span>`,link("Invite Client","invite",{client:c.id}))+card(`Linked Projects (${linkedRows.length})`,table(["Project","Phase","Project Lead","Linked On","Actions"],linkedRows),link("+ Link Project","edit",{client:c.id})),"reverse")+
    cols(card("",`<div class="cw-tabs">${["Deliverables","Activity","Invitations"].map(s=>button(s,`tab:${s}`)).join("")}</div>`+
        (tab==="Activity"?timeline([["Client created",c.name,c.created]]):tab==="Invitations"?(c.invitation?pairs([["Email",e(c.email)],["Expiry",`${c.invitation.expiry} days`],["Projects",e(c.invitation.projects.filter(i=>projects[i]).map(i=>projects[i].name).join(", "))]]):"<p>No invitations yet.</p>"):dTable(all().filter(d=>c.projects.includes(d.project)).slice(0,3)))),
    card("Recent Activity",timeline([["Client created",c.name,c.created],...(c.invitation?[["Portal invitation prepared",c.email,c.invitation.date]]:[])])));
}
function drawer(){
    const c=client(), edit=route==="edit", invite=route==="invite", name=invite?"Invite Client":edit?"Edit Client":"Add Client";
    if((edit||invite)&&!c)return dialog(name,"No client selected.",`<p>Create a client first before editing or sending an invitation.</p><div class="cw-footer cw-actions">${link("Back to Clients","index")}</div>`,true);
    const projectsField=`<div class="cw-project-picks">${projects.map((p,i)=>`<label class="cw-line"><input name="projects" type="checkbox" value="${i}" ${(edit||invite)&&c.projects.includes(i)?"checked":""}><span>${sub(p.name,p.description)}</span>${badge(p.progress===100?"Completed":"In Progress")}</label>`).join("")||"<p>No active projects in this workspace.</p>"}</div>`;
    const inviteNote=apiMode?`Invitation email will be queued for <strong>${e(c.email)}</strong>.`:`Invitation for <strong>${e(c.email)}</strong>. The demo stores the invitation locally.`;
    const body=invite?section("Client",`<div class="cw-line">${ico(e(initials(c.name)))}<div>${sub(c.name,c.company)}</div><div>${sub(c.email,c.phone)}</div></div>`)+section("Select Projects to Share",projectsField)+section("Portal Access & Permissions",`<div class="cw-tags">${["View Projects","View Deliverables","Submit Reviews","Request Changes"].map(s=>badge(s)).join("")}</div>`)+field("Invitation Expiry",select("expiry","",[[7,"7 Days"],[14,"14 Days"],[30,"30 Days"]]))+`<p class="cw-note">${inviteNote}</p>`:
    section("Contact Information",`<div class="cw-form-grid">${field("Full Name *",input("name",edit?c.name:"","text",true))}${field("Job Title or Role (optional)",input("role",edit?c.role:""))}${field("Email Address *",input("email",edit?c.email:"","email",true))}${field("Phone Number",input("phone",edit?c.phone:"","tel"))}</div>`)+
    section("Business Information",field("Company / Business Name *",input("company",edit?c.company:"","text",true))+field("Notes (optional)",`<textarea name="notes" maxlength="500">${e(edit?c.notes:"")}</textarea>`))+
    section("Linked Projects",projectsField)+`<p class="cw-note">${edit?"Updating contact information preserves existing invitations.":"Portal access is set up separately after creating the contact."}</p>`;
    return dialog(name,invite?"Give this client access to a limited project portal.":edit?"Update client information and project associations.":"Create a new client contact for this workspace.",
        `<form class="cw-stack" data-form="${route}">${body}<div class="cw-footer cw-actions cw-drawer-footer">${edit?button("Archive Client","archive"):""}<span class="cw-spacer"></span>${link("Cancel","index")}<button class="cw-button primary">${invite?"Send Invitation":edit?"Save Changes":"Save Client"}</button></div></form>`,true);
}
function section(s,b){return `<section class="cw-form-section"><h3>${e(s)}</h3>${b}</section>`;}
function dialog(s,d,b,drawer=false){
    return `<dialog class="cw-dialog ${drawer?"drawer":route==="review"?"cw-review-dialog":""}" aria-labelledby="cw-dialog-title"><header><div><h2 id="cw-dialog-title">${e(s)}</h2><p>${e(d)}</p></div>${button("×","close")}</header>${b}</dialog>`;
}
function dTable(list,compact=false){
    return table(["Deliverable",...(portal?["Project"]:[]),"Version","Submitted On","Status","Actions"],list.map(d=>{
        const v=current(d);
        if(!v)return [`<span class="cw-line">${ico("▧")}<span>${sub(d.name,d.description)}</span></span>`,...(portal?[e(pName(d.project))]:[]),badge("Draft"),"—",badge(d.status||"Draft"),
            `<div class="cw-actions">${!portal?link("Add Version","submit",{item:d.id,project:d.project}):""}</div>`];
        return [`<span class="cw-line">${ico("▧")}<span>${sub(d.name,d.description)}</span></span>`,...(portal?[e(pName(d.project))]:[]),badge(`V${v.number}`),e(v.date),badge(v.status),
        `<div class="cw-actions">${link("View","deliverable",{item:d.id})}${route==="deliverables"&&!portal?button("Select",`select:${d.id}`):""}${portal&&!compact&&v.status==="Awaiting Review"?link("Review","review",{item:d.id},true):""}</div>`];
    }));
}
function preview(d,v){
    if(!v)return `<div class="cw-placeholder">${ico("▧")}<strong>${e(d.name)}</strong><small>No version uploaded yet</small></div>`;
    const file=v.files.find(f=>f.id&&/\.(jpg|jpeg|png)$/i.test(f.name));
    if(file)return `<img class="cw-preview" alt="${e(d.name)} preview" data-preview-file="${e(file.id)}">`;
    if(apiMode||d.id!==0)return `<div class="cw-placeholder">${ico("▧")}<strong>${e(d.name)}</strong><small>Preview unavailable</small></div>`;
    const image = new URL("../../../public/assets/illustrations/clients/restaurant-homepage.png", import.meta.url);
    return `<img class="cw-preview cw-restaurant-preview" src="${e(image.href)}" width="495" height="260" alt="Restaurant homepage featuring Taste the Best Cuisine and a plate of pasta">`;
}
function filesCard(v){
    if(!v)return card("Files (0)","<p>No files attached.</p>");
    return card(`Files (${v.files.length})`,v.files.map(f=>`<div class="cw-file"><span class="cw-line">${ico("▤")}<span>${sub(f.name,f.size)}</span></span>${f.id?button("↓ Download",`download:${f.id}`):"<small>Sample file</small>"}</div>`).join("")||"<p>No files attached.</p>");
}
function deliverablesPage(reviews=false){
    const id=project();
    if(id<0)return title(reviews?"Reviews":"Deliverables","No shared projects available yet.")+projectBanner(id);
    const ds=all().filter(d=>match("project",d.project)&&(filters.project!==undefined||(portal&&!args.has("project"))||d.project===id));
    const list=ds.filter(d=>contains(d.name,d.description)&&(filters.status===undefined&&reviews?current(d)?.status==="Awaiting Review":match("status",current(d)?.status??"Draft")));
    const d=list.find(d=>String(d.id)===String(selected))||list[0];
    const totals=stats(stat("Total Deliverables",ds.length,"▱","violet"),...statuses.map((s,i)=>stat(s,ds.filter(d=>current(d)?.status===s).length,["◷","✓","↻"][i],["amber","","rose"][i])));
    const controls=filter(search("Search deliverables by title..."),select("project","All Projects",pc()),select("status","All Statuses",statuses));
    const statusTabs=`<nav class="cw-tabs">${["",...statuses].map(s=>button(`${s||"All"} (${s?ds.filter(d=>current(d)?.status===s).length:ds.length})`,`status:${s}`)).join("")}</nav>`;
    const body=controls+statusTabs+card("",dTable(list));
    const staffActions=portal?link("Project Overview","project",{project:id},true):`${button("+ New Deliverable","deliverable-dialog")}${link("Submit Deliverable","submit",{project:id},true)}`;
    return title(reviews?"Reviews":"Deliverables","Review shared deliverables, check their latest versions, and provide your feedback.",staffActions,link(pName(id),"project",{project:id}))+
        (portal?"":projectBanner(id)+pTabs(id))+totals+
        (!portal&&d&&current(d)?cols(body,card("Selected Deliverable",`<div class="cw-selected-preview">${preview(d,current(d))}<div><h3>${e(d.name)}</h3><small>Version V${current(d).number}</small>${badge(current(d).status)}</div></div>${pairs([["Version",`V${current(d).number}`],["Submitted On",e(current(d).date)],["Summary",e(d.description)]])}${portal||d.canReview?link("Review & Provide Feedback","review",{item:d.id},true):link("Open Deliverable","deliverable",{item:d.id},true)}`)):body);
}
function dBanner(d,v,extra=""){
    return `<section class="cw-banner">${ico("▧")}<div>${sub(d.name,`${pName(d.project)} · ${d.description}`)}</div>${badge(v?.status||d.status||"Draft")}<div>${sub(v?`V${v.number}`:"—","Current Version")}</div><div>${sub(v?.date||"—","Submitted On")}</div>${extra}</section>`;
}
function shortHistory(d){
    return card("Version History",`<ol class="cw-timeline cw-short-history">${visible(d).map(v=>`<li><div>${sub(`V${v.number}`,v.date)}</div>${badge(v.status)}${link("View","versions",{item:d.id,version:v.number})}</li>`).join("")||"<li>No versions yet.</li>"}</ol>`);
}
function vInfo(v){
    if(!v)return card("Version Details","<p>No version selected.</p>");
    return card("Version Details",pairs([["Version",`V${v.number}`],["Submitted On",e(v.date)],["By",e(v.by||"Project Team")],["Notes",e(v.notes)]]));
}
function history(d){
    return card("Version History",table(["Version","Submitted On","Notes","Status","Actions"],visible(d).map(v=>[`<strong>V${v.number}</strong>`,e(v.date),e(v.notes),badge(v.status),link("View","versions",{item:d.id,version:v.number})])));
}
function comments(d){
    return d.comments.map(c=>`<article class="cw-comment">${ico(e(initials(c.name||"U")))}<div>${sub(c.name,c.date)}<p>${e(c.text)}</p></div></article>`).join("")||"<p>No comments yet.</p>";
}
function reviewLinks(d,v){
    if(!v||v.status==="Draft")return "";
    if(apiMode&&!portal)return "";
    return `<div class="cw-actions">${link("✓ Approve","review",{item:d.id,version:v.number,decision:"Approved"},true)}${link("↻ Request Changes","review",{item:d.id,version:v.number,decision:"Changes Requested"})}</div>`;
}
function deliverableDetails(){
    const d=item();
    if(!d)return title("Deliverable Details","No deliverables available yet.",link("Back to Deliverables","deliverables"))+card("No Deliverable","<p>There are no deliverables to display.</p>");
    const v=version(d);
    const previewHref=!apiMode&&d.id===0?new URL("../../../public/assets/illustrations/clients/restaurant-homepage.png", import.meta.url).href:"";
    const previewActions=previewHref?`<a class="cw-button" href="${e(previewHref)}" target="_blank" rel="noopener">Open in New Tab ↗</a><a class="cw-button" href="${e(previewHref)}" download>↓ Download Preview</a>`:"";
    return title("Deliverable Details","View the deliverable, its latest version, review history, and share your feedback.",link("View Versions","versions",{item:d.id}),link("Deliverables","deliverables",{project:d.project}))+dBanner(d,v)+
      cols(cols(card(`Preview — ${d.name} (${v?`V${v.number}`:"No version"})`,preview(d,v)+`<div class="cw-preview-actions">${previewActions}</div>`),vInfo(v)+filesCard(v),"balanced")+history(d),
      card("Review & Feedback",`<nav class="cw-tabs">${button(`Comments (${d.comments.length})`,"tab:Comments")}${button("Activity","tab:Activity")}</nav>${tab==="Activity"?timeline(timeEvents(data.activity.filter(ev=>ev[3]===d.project))):comments(d)}<form class="cw-composer" data-form="comment">${textarea("text","","Add a comment or feedback...")}<button class="cw-button primary">Send</button></form>${reviewLinks(d,v)}`));
}
function versionsPage(){
    const d=item();
    if(!d)return title("Deliverable Versions","No deliverables available yet.",link("Back to Deliverables","deliverables"));
    const v=version(d);
    if(!v)return title("Deliverable Versions","No versions uploaded yet.",portal?"":link("+ Add New Version","submit",{item:d.id,project:d.project},true),link(d.name,"deliverable",{item:d.id}));
    const rows=visible(d).map(entry=>`<li><article class="${v===entry?"cw-picked":""}"><div>${sub(`V${entry.number}`,entry.date)}${badge(entry===current(d)?"Current Version":entry.status)}</div><p>${e(entry.notes)}</p><div>${entry.files.length} Files ${link("View","versions",{item:d.id,version:entry.number})}</div></article></li>`).join("");
    return title("Deliverable Versions","Track all submitted versions, review decisions, and changes over time.",portal?"":link("+ Add New Version","submit",{item:d.id,project:d.project},true),link(d.name,"deliverable",{item:d.id}))+dBanner(d,v,`<div>${sub(visible(d).length,"Total Versions")}</div>`)+
      cols(card("Version Timeline",`<ol class="cw-timeline cw-version-list">${rows}</ol>`),card(`Version V${v.number}`,`<nav class="cw-tabs">${["Overview","Files","Review"].map(s=>button(s,`tab:${s}`)).join("")}</nav>${tab==="Files"?filesCard(v):tab==="Review"?comments(d):`${preview(d,v)}<h3>Version Notes</h3><p class="cw-note">${e(v.notes)}</p>`}${reviewLinks(d,v)}`,badge(v.status)),"balanced");
}
function reviewDialog(){
    const d=item();
    if(!d||!version(d))return dialog("Review Deliverable","No submitted version is available to review.",`<div class="cw-footer cw-actions">${link("Back","deliverables")}</div>`);
    const v=version(d),choice=args.get("decision")||"";
    return dialog("Review Deliverable","",dBanner(d,v)+cols(vInfo(v)+filesCard(v)+shortHistory(d),
        card("Preview",preview(d,v))+card("Review & Feedback",`<form id="cw-review" data-form="review" class="cw-stack">${field("Your Comments (required for change requests)",`<textarea name="text" maxlength="1000" placeholder="Please share your feedback or request changes..."></textarea>`)}
        <div role="group" aria-label="Decision"><label><input type="radio" name="decision" value="Approved" ${choice==="Approved"?"checked":""}> Approve Version</label> <label><input type="radio" name="decision" value="Changes Requested" ${choice==="Changes Requested"?"checked":""}> Request Changes</label></div></form>`),"balanced")+
        `<footer class="cw-actions cw-footer">${link("Cancel","deliverable",{item:d.id,version:v.number})}<span class="cw-spacer"></span><button form="cw-review" name="commit" value="Approved" class="cw-button primary">✓ Approve Version</button><button form="cw-review" name="commit" value="Changes Requested" class="cw-button orange">Request Changes</button></footer>`);
}
function submitPage(){
    const initial=item(),id=args.has("item")&&initial?initial.project:project();
    const options=data.deliverables.filter(d=>d.project===id);
    const d=options.find(d=>String(d.id)===String(initial?.id))||options[0];
    if(!d)return title("Submit Deliverable","This project has no deliverables to update.",button("+ New Deliverable","deliverable-dialog",true)+link("Back to Deliverables","deliverables",{project:id}));
    const v=current(d);
    const number=(d.versions.length?Math.max(...d.versions.map(v=>v.number)):0)+1;
    const fileInput=`<label class="cw-drop">☁ Drag & drop file here, or click to browse<small>${apiMode?"Single file per version · ":"Multiple files · "}PDF, PNG, JPG, ZIP · 50 MB max</small><input name="uploads" type="file" ${apiMode?"":"multiple"} accept=".pdf,.png,.jpg,.jpeg,.zip"></label>`;
    return title("Submit Deliverable","Create a new deliverable version and share it with the client for review.","",link("Deliverables","deliverables",{project:id}))+
        cols(projectBanner(id)+card("",`<form class="cw-stack" data-form="submit"><div class="cw-form-grid">${field("Deliverable *",select("item","",options.map(d=>[d.id,d.name])))}${field("Version *",`<input type="number" min="1" name="number" value="${number}" ${apiMode?"readonly":""} required>`)}</div>
        ${field("Title *",input("title",`${d.name} – Version ${number}`,"text",true))}${field("Description / Release Notes *",textarea("notes","","Describe the changes in this version.",500))}
        ${fileInput}<div data-files></div>
        <label><input type="checkbox" name="share" checked> Share with Client</label><footer class="cw-actions cw-footer">${link("Cancel","deliverables",{project:id})}<button class="cw-button" name="commit" value="draft">Save as Draft</button><span class="cw-spacer"></span><button class="cw-button primary" name="commit" value="submit">Submit for Review</button></footer></form>`),
        card("Submission Preview",preview(d,v))+shortHistory(d));
}
function milestonesPage(){
    const id=project();
    if(id<0)return title("Client Milestones","No projects available yet.")+projectBanner(id);
    const source=milestonesFor(id);
    const list=source.map((m,i)=>[m,i]);
    const status=n=>n===100?"Completed":n?"In Progress":"Upcoming";
    const filtered=list.filter(([[s,d,due,n]])=>contains(s,d)&&match("status",status(n))&&(!filters.period||due.toLowerCase().includes(filters.period.slice(0,3).toLowerCase())));
    const pickKey=selected??args.get("milestone")??(apiMode?0:(portal?2:3));
    const m=filtered.find(([,i])=>String(i)===String(pickKey))?.[0]||filtered[0]?.[0];
    const group=(s,list)=>card(`${s} Milestones (${list.length})`,table(["Milestone","Summary","Due Date","Status","Progress","Actions"],list.map(([[s,d,date,n],i])=>[e(s),e(d),e(date),badge(status(n)),`${n}% ${bar(n)}`,button("View",`select:${i}`)])));
    const portalGroup=(label,items)=>card(`${label} Milestones (${items.length})`,`<ol class="cw-timeline cw-portal-milestones">${items.map(([[name,description,due,progress],i])=>`<li class="${m===source[i]?"cw-picked":""}"><span class="cw-line">${ico(progress===100?"✓":"▱")}<span>${sub(name,description)}</span></span><time>${e(due)}</time>${badge(status(progress))}${button("View",`select:${i}`)}</li>`).join("")||"<li>No milestones in this group.</li>"}</ol>`);
    const groupView=portal?portalGroup:group;
    const complete=groupView("Completed",filtered.filter(([[,,,n]])=>n===100)),upcoming=groupView("Upcoming",filtered.filter(([[,,,n]])=>n<100));
    const periods=[...new Set(source.map(([,,due])=>due).filter(Boolean))];
    const relatedLink=!apiMode?[["Related Deliverable",link("Homepage Design (V2)","deliverable",{item:0})]]:[];
    return title("Client Milestones",portal?`Track the key milestones and progress for ${pName(id)}.`:"View the shared project milestones, progress and key dates.",link(portal?"← Back to Project":"Project Overview","project",{project:id}))+projectBanner(id)+(portal?"":pTabs(id))+
      filter(search("Search milestones by title..."),select("status","All Statuses",["Completed","In Progress","Upcoming"]),...(periods.length?[select("period","All Dates",periods)]:[]))+
      cols(portal?complete+upcoming:upcoming+complete,m?card("Milestone Details",`<h3>${e(m[0])}</h3><p>${e(m[1])}</p>${pairs([["Due Date",e(m[2])],["Status",badge(status(m[3]))],["Progress",`${m[3]}% ${bar(m[3])}`],...relatedLink])}<h3>Public Notes</h3><p class="cw-note">${e(m[1]||"No public notes.")}</p>`):card("Milestone Details","<p>No milestones recorded for this project yet.</p>"));
}
function timeEvents(list){
    return list.map(([s,d,date,p,kind,id])=>[s,`${d}${projects[p]?` · ${projects[p].name}`:""}`,date,url(kind,kind==="change-request"?{request:id}:{project:p,...(id===undefined?{}:{item:id})})]);
}
function projectPage(){
    const id=project(),p=projects[id];
    if(!p)return title("Client Project Overview","No shared projects available yet.")+projectBanner(id);
    const list=all().filter(d=>d.project===id), ms=milestonesFor(id);
    const clientLabel=p.clientName||(apiMode?(session.name||"Client"):"Northstar Studio");
    return title("Client Project Overview","Track progress, review shared deliverables, and provide your feedback.",link("Submit Feedback","reviews",{project:id},true))+projectBanner(id)+
        cols(card("Project Details",pairs([["Client",e(clientLabel)],["Project",e(p.name)],["Current Stage",badge(p.progress===100?"Completed":(p.status||"Development"))],["Progress",`${p.progress}% ${bar(p.progress)}`]])),
        card("Milestone Timeline",ms.length?`<ol class="cw-milestone-line">${ms.map(([s,,d,n],i)=>`<li><a href="${url("milestones",{project:id,milestone:i})}"><span>${n===100?"✓":n?"●":"○"}</span>${sub(s,d)}</a></li>`).join("")}</ol>`:"<p>No milestones yet.</p>",link("View All Milestones →","milestones",{project:id})),"reverse")+
        cols(card("",pTabs(id)+`<h2>Shared Deliverables (${list.length})</h2>`+dTable(list.slice(0,3))),
        card("Recent Activity",timeline(timeEvents(data.activity.filter(ev=>ev[3]===id).slice(0,3))),link("View All Activity →","activity",{project:id})));
}
function dashboard(){
    const list=all().filter(d=>match("project",d.project)),pending=list.filter(d=>current(d)?.status==="Awaiting Review"),visibleProjects=pc().filter(([id])=>match("project",id));
    let nextMilestone=null;
    projects.forEach((p,idx)=>{
        if(!match("project",idx))return;
        for(const m of milestonesFor(idx)){
            if(m[3]<100&&!nextMilestone)nextMilestone={title:m[0],project:p.name,due:m[2],projectId:idx};
        }
    });
    const nextCard=nextMilestone?card("Next Milestone",sub(nextMilestone.title,`${nextMilestone.project} · ${nextMilestone.due}`),link("View","milestones",{project:nextMilestone.projectId})):card("Next Milestone",sub("No upcoming milestones","Milestones shared with you will appear here."),link("View","milestones"));
    return title("Client Portal Dashboard","A summary of your shared projects, deliverables, and pending actions.",`<div data-filters>${select("project",`All Projects (${visibleProjects.length})`,pc())}</div>`)+
        stats(stat("Shared Projects",visibleProjects.length,"▱"),stat("Deliverables",list.length,"▧","violet"),stat("Pending Reviews",pending.length,"◷","amber"),stat("Approved",list.filter(d=>current(d)?.status==="Approved").length,"✓"))+
        cols(card("Your Projects",visibleProjects.map(([id,s])=>`<div class="cw-project-row"><span>${sub(s,projects[id].description)}</span>${bar(projects[id].progress)}<strong>${projects[id].progress}%</strong>${link("Open Project","project",{project:id})}</div>`).join("")||"<p>No shared projects yet.</p>"),
        nextCard+card("Pending Approvals",pending.map(d=>`<div class="cw-file"><span>${sub(d.name,pName(d.project))}</span>${link("Review","review",{item:d.id})}</div>`).join("")||"<p>No pending approvals.</p>"))+
        cols(card("Latest Deliverables",dTable(list.slice(0,3),true),link("View All Deliverables →","deliverables")),
        card("Recent Activity",timeline(timeEvents(data.activity.filter(ev=>match("project",ev[3])).slice(0,3))),link("View All Activity →","activity")));
}
function deliverableDialog(){
    const id=project();
    return dialog("New Deliverable","Create a deliverable container before uploading versions.",`<form data-form="deliverable" class="cw-stack">${field("Project",select("project","",pc()))}${field("Title *",input("title","","text",true))}${field("Description",textarea("description","","Describe what this deliverable covers."))}${`<input type="hidden" name="defaultProject" value="${id>=0?id:0}">`}<button class="cw-button primary">Create Deliverable</button></form>`);
}
function requestList(){
    const id=project(),list=data.requests.filter(r=>{
        const deliv=data.deliverables.find(d=>d.id===r.deliverable);
        return match("status",r.status)&&match("priority",r.priority)&&match("item",r.deliverable)&&(!deliv||match("project",deliv.project));
    });
    return title("Change Requests","Track and manage revision requests for shared deliverables.",all().length?button("+ Create Change Request","request-dialog",true):"",link(pName(id),"project",{project:id}))+projectBanner(id)+
        stats(stat("All Requests",data.requests.length,"▱"),...reqStatuses.map((s,i)=>stat(s,data.requests.filter(r=>r.status===s).length,["◷","↻","✓","▤"][i])))+
        filter(select("project","All Projects",pc()),select("item","All Deliverables",all().map(d=>[d.id,d.name])),select("status","All Statuses",reqStatuses),select("priority","All Priorities",["High","Medium","Low"]))+
        card("",table(["#","Change Request","Deliverable & Version","Priority","Status","Created On","Last Update","Actions"],list.map(r=>{
            const d=data.deliverables.find(d=>d.id===r.deliverable);
            return [code(r.no||r.id),sub(r.title,r.text),sub(d?.name||"Deliverable",`V${r.version}`),badge(r.priority||"Medium"),badge(r.status),e(r.date),e(r.updates.at(-1)?.date||r.date),link("View","change-request",{request:r.id})];
        })));
}
const code=id=>Number.isFinite(Number(id))?`CR-${String(id).padStart(3,"0")}`:`CR-${String(id).slice(0,6).toUpperCase()}`;
function requestDetails(){
    const r=request();
    if(!r)return title("Change Request Details","No change requests found yet.",link("Back to Change Requests","change-requests"))+card("No Change Requests","<p>No change requests have been submitted yet.</p>");
    const d=data.deliverables.find(d=>d.id===r.deliverable)||{id:"",name:"Deliverable",project:0};
    const q={item:d.id,version:r.version};
    const clarificationCard=apiMode?"":card("Add a Clarification",`<form data-form="clarification" class="cw-stack">${textarea("text","","Add a message or ask for an update...",500)}<button class="cw-button primary">Send Update</button></form>`);
    return title("Change Request Details","Track the request, updates, and the new submitted version.",link("View Deliverable","deliverable",q)+(r.result?link(`View New Version (V${r.result})`,"versions",{item:d.id,version:r.result},true):""),link("Change Requests","change-requests"))+
        `<section class="cw-banner">${ico("▤")}<strong>${code(r.no||r.id)}</strong><div>${sub(r.title,`${pName(d.project)} · ${d.name}`)}</div><div>${badge(r.priority||"Medium")}</div><div>${sub(r.date,"Created On")}</div>${badge(r.status)}</section>`+
        cols(card("Client Feedback (Change Request)",`<p class="cw-note">${e(r.text)}</p>`)+card("Linked Deliverable",sub(d.name,`Version V${r.version}`),link("View Version","versions",q))+
        clarificationCard,
        card("Update Timeline",timeline([["Change Request Created","You requested changes to the deliverable.",r.date],...r.updates.map(u=>[u.title,u.text,u.date])]),
        portal?"":`<div data-filters>${select("request-status","Update Status",reqStatuses)}</div>`)+(r.status==="Resolved"?card("Resolution Summary",`<p>${e(r.updates.at(-1)?.text||"The requested changes have been implemented.")}</p>`):""),"balanced");
}
function requestDialog(){
    return dialog("Create Change Request","Add feedback to a shared deliverable.",`<form data-form="request" class="cw-stack">${field("Deliverable",select("item","",all().map(d=>[d.id,d.name])))}${field("Title",input("title","","text",true))}${field("Priority",select("priority","",["Medium","High","Low"]))}${field("Feedback",textarea("text","","Describe what should change."))}<button class="cw-button primary">Create Request</button></form>`);
}
function activityPage(){
    const newest=Math.max(Date.now(),...data.activity.map(ev=>Date.parse(ev[2])||0));
    const list=data.activity.filter(ev=>match("project",ev[3])&&match("type",ev[0])&&(!filters.range||(Date.parse(ev[2])||0)>=newest-Number(filters.range)*86400000));
    return title("Client Activity","A timeline of updates, shared deliverables, reviews, and change requests for your projects.")+
        cols(filter(select("project","All Projects",pc()),select("type","All Activities",[...new Set(data.activity.map(ev=>ev[0]))]),select("range","All Dates",[[7,"Last 7 Days"],[30,"Last 30 Days"]]))+
        card("Activity Feed",timeline(timeEvents(list)),`<small>${list.length} Activities Found</small>`),
        card("Activity Overview",stats(stat("New Versions",list.filter(ev=>ev[0]==="New Version Shared"||ev[0].includes("Published")).length,"▧"),stat("Change Requests",list.filter(ev=>ev[0].includes("Change Request")||ev[0].includes("ChangeRequest")).length,"↻","amber"),stat("Approvals",list.filter(ev=>ev[0]==="Review Completed"||ev[0].includes("Approved")).length,"✓"),stat("Deliverables",list.filter(ev=>ev[0].includes("Deliverable")).length,"▤","violet")))+
        card("Recent Deliverables",all().slice(0,2).map(d=>`<div class="cw-file"><span>${sub(d.name,`V${current(d)?.number??1}`)}</span>${link("View","deliverable",{item:d.id})}</div>`).join("")||"<p>No deliverables yet.</p>")+
        card("Quick Actions",`<div class="cw-actions">${link("View Deliverables","deliverables")}${all().length?button("Create Change Request","request-dialog",true):""}</div>`));
}let database;
const fileUrls=new Map();
function fileDb(){
    return database ||= new Promise((resolve,reject)=>{
        const opening=indexedDB.open("taskflow-client-files",1);
        opening.onupgradeneeded=()=>opening.result.createObjectStore("files");
        opening.onsuccess=()=>resolve(opening.result);
        opening.onerror=()=>reject(opening.error);
    });
}
async function persistFiles(){
    if(!files.length)return [];
    const db=await fileDb();
    return new Promise((resolve,reject)=>{
        const tx=db.transaction("files","readwrite");
        const result=files.map(f=>{
            const id=crypto.randomUUID();
            tx.objectStore("files").put(f,id);
            return {id,name:f.name,size:`${Math.max(1,Math.round(f.size/1024))} KB`};
        });
        tx.oncomplete=()=>resolve(result);
        tx.onerror=()=>reject(tx.error);
        tx.onabort=()=>reject(tx.error);
    });
}
async function fileUrl(id){
    if(apiMode)return live.fileUrl(id);
    if(!fileUrls.has(id)){
        const db=await fileDb();
        const file=await new Promise((resolve,reject)=>{
            const read=db.transaction("files").objectStore("files").get(id);
            read.onsuccess=()=>resolve(read.result);
            read.onerror=()=>reject(read.error);
        });
        if(!file)throw Error("This file is unavailable in this browser.");
        fileUrls.set(id,{href:URL.createObjectURL(file),name:file.name});
    }
    return fileUrls.get(id);
}
function portalFrame(){
    const nav=[["⌂","Dashboard","index"],["▱","Projects","project"],["▧","Deliverables","deliverables"],["✓","Reviews","reviews"],["↔","Change Requests","change-requests"],["⌁","Activity","activity"]];
    const active=["deliverable","review","versions"].includes(route)?"deliverables":route==="milestones"?"project":route==="change-request"?"change-requests":route;
    const displayName=session.name||(apiMode?"Client User":"Northstar Studio");
    document.querySelector("#portal-sidebar").innerHTML=`<a href="index.html"><img src="../../public/assets/branding/logo-light.png" alt="TaskFlow"><span class="cw-portal-badge">Client Portal</span></a><nav>${nav.map(([i,s,p])=>`<a href="${url(p)}" ${active===p?'aria-current="page"':""}><span aria-hidden="true">${glyph(i)}</span>${s}</a>`).join("")}</nav><div class="cw-portal-account">${ico(e(initials(displayName||"CU")))}<div>${sub(displayName,"Client Portal")}</div></div>`;
}
const routeViews={
    index:portal?dashboard:clientList, details:clientDetails, create:clientList, edit:clientList, invite:clientList,
    project:projectPage, milestones:milestonesPage, deliverables:deliverablesPage, deliverable:deliverableDetails,
    submit:submitPage, versions:versionsPage, review:versionsPage, "change-requests":requestList,
    "change-request":requestDetails, activity:activityPage, reviews:()=>deliverablesPage(true)
};
const drawerRoutes=["create","edit","invite"];
function render(keepFilter){
    root.dataset.screen=route;
    const options=pc();
    const top=portal?`<header class="cw-portal-top"><select aria-label="Open project" data-project-jump>${options.length?options.map(([id,label])=>`<option value="${id}" ${project()===id?"selected":""}>${e(label)}</option>`).join(""):`<option value="">No shared projects</option>`}</select>${button("Sign Out","signout")}</header>`:"";
    root.innerHTML=top+(routeViews[route]||routeViews.index)()+
        (drawerRoutes.includes(route)?drawer():route==="review"?reviewDialog():modal==="request"?requestDialog():modal==="deliverable"?deliverableDialog():"");
    root.querySelectorAll("[data-filters] [name]").forEach(control=>{
        if(control.name in filters)control.value=filters[control.name];
    });
    if(route==="submit"){
        const control=root.querySelector('[name="item"]');
        const picked=item();
        if(control&&picked&&[...control.options].some(o=>o.value===String(picked.id)))control.value=String(picked.id);
        showFiles();
    }
    root.querySelectorAll("[data-preview-file]").forEach(async img=>{
        try{img.src=(await fileUrl(img.dataset.previewFile)).href;}
        catch{img.replaceWith(document.createTextNode("Preview unavailable"));}
    });
    const active=root.querySelector("dialog");
    if(active){
        active.showModal();
        active.addEventListener("cancel",event=>{event.preventDefault();closeDialog();});
    }
    if(keepFilter){
        const control=root.querySelector(`[data-filters] [name="${keepFilter}"]`);
        control?.focus();
    }
    document.title=`${active?.querySelector("h2").textContent||root.querySelector("h1")?.textContent||"Clients"} — TaskFlow`;
}
function closeDialog(){
    if(drawerRoutes.includes(route))return go("index");
    if(route==="review"){
        const d=item();
        if(d)return go("deliverable",{item:d.id,version:version(d)?.number});
        return go("deliverables");
    }
    modal="";
    render();
}
function download(href,name){
    const anchor=document.createElement("a");
    anchor.href=href;
    anchor.download=name;
    anchor.click();
}
function showFiles(){
    const target=root.querySelector("[data-files]");
    if(target)target.innerHTML=files.map((f,i)=>`<div class="cw-file">${sub(f.name,`${Math.max(1,Math.round(f.size/1024))} KB`)}${button("Remove",`remove:${i}`)}</div>`).join("");
}
function addFiles(incoming){
    const input=root.querySelector('[name="uploads"]');
    const chosen=[...incoming];
    const rejected=chosen.some(f=>f.size>50*1024*1024||!/\.(pdf|png|jpe?g|zip)$/i.test(f.name));
    input.value="";
    const accepted=chosen.filter(f=>f.size<=50*1024*1024&&/\.(pdf|png|jpe?g|zip)$/i.test(f.name));
    if(apiMode&&accepted.length)files=accepted.slice(0,1);
    else files.push(...accepted);
    if(rejected){
        input.setCustomValidity("Use PDF, PNG, JPG or ZIP files up to 50 MB each.");
        input.reportValidity();
        input.setCustomValidity("");
    }
    showFiles();
}
root.addEventListener("change",async event=>{
    const control=event.target;
    if(control.matches("[data-project-jump]"))return control.value===""?undefined:go("project",{project:control.value});
    if(control.name==="uploads")return addFiles(control.files);
    if(route==="submit"&&control.name==="item")return go("submit",{item:control.value});
    if(control.closest("[data-filters]")&&control.type!=="search"){
        if(control.name==="request-status"){
            if(!control.value)return;
            const r=request();
            if(!r)return;
            if(apiMode){
                try{await live.setRequestStatus(r,control.value);}
                catch(error){showToast(error.message||"Could not update request status.", { type: "error" });}
            }else{
                r.status=control.value;
                r.updates.push({title:control.value,text:"The project team updated the request status.",date:date()});
                save();
            }
        }else filters[control.name]=control.value;
        render(control.name);
    }
});
root.addEventListener("input",event=>{
    const control=event.target;
    if(control.type==="search"&&control.closest("[data-filters]")){
        filters.q=control.value;
        render("q");
    }
});
root.addEventListener("dragover",event=>{
    if(event.target.closest(".cw-drop"))event.preventDefault();
});
root.addEventListener("drop",event=>{
    if(!event.target.closest(".cw-drop"))return;
    event.preventDefault();
    addFiles(event.dataTransfer.files);
});
root.addEventListener("click",async event=>{
    const trigger=event.target.closest("[data-action]");
    if(!trigger)return;
    const [cmd,value]=trigger.dataset.action.split(":");
    switch(cmd){
    case "close": return closeDialog();
    case "select": selected=value;break;
    case "status": filters.status=value;break;
    case "tab": tab=value;break;
    case "reset": Object.keys(filters).forEach(k=>delete filters[k]);break;
    case "request-dialog": modal="request";break;
    case "deliverable-dialog": modal="deliverable";break;
    case "archive":
        if(!(await confirmDialog({title:"Archive this client?",body:"The client moves to the archive and can be restored later.",confirmText:"Archive",danger:true})))return;
        if(apiMode){
            try{await live.archiveClient(client());return go("index");}
            catch(error){return showToast(error.message||"Could not archive client.", { type: "error" });}
        }
        client().status="Archived";save();return go("index");
    case "signout": await signOut();return location.assign(portal?portalLogin:`${auth}login.html`);
    case "remove": files.splice(Number(value),1);return showFiles();
    case "download":
        try{const file=await fileUrl(value);download(file.href,file.name);}
        catch(error){showToast(error.message, { type: "error" });}
        return;
    case "export": {
        const csvCell=s=>`"${String(s??"").replace(/^[=+@-]/,"'$&").replaceAll('"','""')}"`;
        const rows=[["Client","Company","Email","Status"],...data.clients.map(c=>[c.name,c.company,c.email,c.status])];
        const href=URL.createObjectURL(new Blob([rows.map(r=>r.map(csvCell).join(",")).join("\r\n")],{type:"text/csv"}));
        download(href,"taskflow-clients.csv");
        setTimeout(()=>URL.revokeObjectURL(href),1000);
        return;
    }
    }
    render();
});
function newRequest(d,v,title,text,priority){
    const id=Math.max(0,...data.requests.map(r=>r.id))+1;
    data.requests.unshift({id,title,text,deliverable:d.id,version:v.number,priority,status:"Open",date:date(),updates:[]});
    data.activity.unshift(["Change Request Created",title,date(),d.project,"change-request",id]);
    return id;
}
root.addEventListener("submit",async event=>{
    const form=event.target.closest("[data-form]");
    if(!form)return;
    event.preventDefault();
    const formData=new FormData(form);
    const get=name=>String(formData.get(name)||"").trim();
    const commit=event.submitter?.value;
    const kind=form.dataset.form;
    if(form.dataset.saving)return;
    form.dataset.saving="true";
    try{
        if(kind==="create"||kind==="edit"){
            const name=get("name"),company=get("company"),email=get("email");
            if(!name||!company||!email)throw Error("Enter a name, company and email address.");
            const payload={name,company,email,phone:get("phone"),role:get("role"),notes:get("notes"),projects:formData.getAll("projects").map(Number)};
            if(apiMode){
                const saved=await live.saveClient(kind==="edit"?client():null,payload);
                return go("details",{client:saved.id});
            }
            const c=kind==="edit"?client():{id:Math.max(-1,...data.clients.map(c=>c.id))+1,status:"Active",created:date(),type:"Corporate Client"};
            if(data.clients.some(other=>other.id!==c.id&&other.email.toLowerCase()===email.toLowerCase()))throw Error("A client with this email already exists.");
            Object.assign(c,{...payload,contact:kind==="edit"&&name===c.name?c.contact:name,activity:date()});
            if(kind==="create")data.clients.push(c);
            save();return go("details",{client:c.id});
        }
        if(kind==="invite"){
            const c=client(),projectIds=formData.getAll("projects").map(Number);
            if(!projectIds.length)throw Error("Choose at least one project to share.");
            if(c.status==="Archived")throw Error("Choose an active client to invite.");
            if(apiMode){
                await live.inviteClient(c,projectIds,get("expiry"));
                return go("details",{client:c.id});
            }
            c.invitation={expiry:Number(get("expiry")),projects:projectIds,date:date()};
            c.status="Invited";c.activity=date();save();return go("details",{client:c.id});
        }
        if(kind==="deliverable"){
            const projectIdx=Number(get("project")||get("defaultProject")||0), dTitle=get("title"), dDesc=get("description");
            if(!projects[projectIdx]||!dTitle)throw Error("Choose a project and enter a deliverable title.");
            if(apiMode){
                const created=await live.createDeliverable(projectIdx,dTitle,dDesc);
                modal="";
                return go("submit",{item:created.id,project:projectIdx});
            }
            const id=Math.max(0,...data.deliverables.map(x=>Number(x.id)||0))+1;
            data.deliverables.push({id,name:dTitle,description:dDesc,project:projectIdx,versions:[],comments:[],status:"Draft"});
            save();modal="";return go("submit",{item:id,project:projectIdx});
        }
        if(kind==="comment"){
            if(!get("text"))throw Error("Enter a comment.");
            if(apiMode){
                await live.addComment(item(),get("text"));
                return render();
            }
            item().comments.push({name:session.name||"Project Team",date:date(),text:get("text")});
        }
        if(kind==="clarification"){
            if(!get("text"))throw Error("Enter a clarification.");
            request().updates.push({title:"Clarification Added",text:get("text"),date:date()});
        }
        if(kind==="request"){
            const d=all().find(d=>String(d.id)===get("item"));
            if(!d||!get("title")||!get("text"))throw Error("Choose a deliverable and enter the request details.");
            if(apiMode){
                const id=await live.createChangeRequest(d,current(d),get("title"),get("text"),get("priority"));
                modal="";
                return go("change-request",{request:id});
            }
            const id=newRequest(d,current(d),get("title"),get("text"),get("priority"));
            save();return go("change-request",{request:id});
        }
        if(kind==="review"){
            const d=item(),v=version(d),decision=commit||get("decision");
            if(!["Approved","Changes Requested"].includes(decision)||v.status==="Draft")throw Error("Choose a submitted version and a review decision.");
            if(decision==="Changes Requested"&&!get("text"))throw Error("Enter feedback to request changes.");
            if(apiMode){
                const crId=await live.submitReview(d,v,decision,get("text"));
                if(decision==="Changes Requested"&&crId)return go("change-request",{request:crId});
                return go("deliverable",{item:d.id,version:v.number});
            }
            if(v.status===decision&&!get("text"))return go("deliverable",{item:d.id,version:v.number});
            v.status=decision;
            if(get("text"))d.comments.push({name:session.name||"Client Review",date:date(),text:get("text")});
            if(decision==="Changes Requested"){
                const id=newRequest(d,v,`Changes for ${d.name}`,get("text"),"Medium");
                save();return go("change-request",{request:id});
            }
            data.activity.unshift(["Review Completed",`${d.name} (V${v.number}) approved.`,date(),d.project,"deliverable",d.id]);
            save();return go("deliverable",{item:d.id,version:v.number});
        }
        if(kind==="submit"){
            const d=data.deliverables.find(d=>String(d.id)===get("item")),number=Number(get("number"));
            if(!d||!Number.isSafeInteger(number)||number<1||!get("title")||!get("notes"))throw Error("Enter a title, version number and release notes.");
            const shared=commit!=="draft"&&formData.has("share");
            if(apiMode){
                if(!files.length)throw Error("Attach a file before uploading a version.");
                const created=await live.submitVersion(d,{notes:get("notes"),file:files[0],share:shared});
                files=[];
                return go("versions",{item:d.id,version:created.number});
            }
            if(d.versions.some(v=>v.number===number))throw Error("That version number is already in use.");
            if(shared&&!files.length)throw Error("Attach a file before submitting for review.");
            const attached=await persistFiles();
            const entry={number,title:get("title"),notes:get("notes"),date:date(),status:shared?"Awaiting Review":"Draft",files:attached};
            if(shared){
                d.versions.unshift(entry);
                data.activity.unshift(["New Version Shared",`${d.name} (V${number}) was submitted for review.`,date(),d.project,"deliverable",d.id]);
            }else d.versions.push(entry);
            save();return go("versions",{item:d.id,version:number});
        }
        save();render();
    }catch(error){
        showToast(error.message||"The change could not be saved.", { type: "error" });
    }finally{
        delete form.dataset.saving;
    }
});
if(!session)location.replace(portal?`${portalLogin}?returnUrl=${encodeURIComponent(location.pathname+location.search)}`:`${auth}session-expired.html`);
else if(portal!==(session.workspaceType==="client"))location.replace(`${auth}access-denied.html`);
else{
    if(portal)portalFrame();
    if(apiMode){
        try{await live.load();}
        catch(error){root.innerHTML=`<section class="cw-card"><h2>Could not load data</h2><p>${e(error.message||"API error")}</p></section>`;}
    }
    if(!apiMode||live.meta.loaded)render();
}
