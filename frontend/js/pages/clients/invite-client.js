var createInvitation = window.TaskFlowClients.createInvitation;
var getClient = window.TaskFlowClients.getClient;
var projects = window.TaskFlowClients.projects;
var refreshIcons = window.TaskFlowCommon.refreshIcons;
var renderSidebar = window.TaskFlowCommon.renderSidebar;
var showToast = window.TaskFlowCommon.showToast;
var pageUrl = window.TaskFlowCommon.pageUrl;

renderSidebar();
const id = new URLSearchParams(window.location.search).get("id") || "cli-1";
const client = getClient(id);
const form = document.querySelector("#inviteClientForm");

if (!client) {
  form.innerHTML = `<h2>Client not found</h2><a class="button secondary" href="index.html">Back</a>`;
} else {
  form.innerHTML = `
    <section class="drawer-section client-invite-card"><h2><i data-lucide="user-round"></i>Client</h2><div class="invite-client"><span class="client-avatar">${window.TaskFlowCommon.initials(client.name)}</span><div class="invite-client-name"><strong>${client.name}</strong><span>${client.company}</span></div><div class="invite-contact"><span><i data-lucide="mail"></i>${client.email}</span><span><i data-lucide="phone"></i>${client.phone}</span></div></div></section>
    <section class="drawer-section"><h2><i data-lucide="folder"></i><span>Select Projects to Share <b>*</b><small>Choose which projects the client can access in the portal.</small></span></h2><label class="form-field project-search"><span class="visually-hidden">Search projects</span><span class="input-with-icon"><i data-lucide="search"></i><input id="projectSearch" type="search" placeholder="Search projects..."></span></label><div class="share-projects">${["Restaurant Website", "Menu Design", "Brand Identity"].map((project,index)=>`<label class="share-project"><input type="checkbox" name="projects" value="${project}" ${index<2?"checked":""}><span class="project-checkbox"></span><span class="share-project-copy"><strong>${project}</strong><small>${["Website redesign and online presence","Digital menu and print assets","Logo, guidelines and brand assets"][index]}</small></span><em class="phase ${index===1?"complete":"progress"}">${index===1?"Completed":"In Progress"}</em></label>`).join("")}</div></section>
    <section class="drawer-section"><h2><i data-lucide="shield-check"></i><span>Portal Access &amp; Permissions<small>The client will have limited access to the selected projects only.</small></span></h2><div class="permission-list">${[["eye","View Projects"],["layers-3","View Deliverables"],["calendar-days","Submit Reviews"],["message-square","Request Changes"]].map(([icon,label])=>`<label><input type="checkbox" checked><i data-lucide="${icon}"></i>${label}<b>✓</b></label>`).join("")}</div></section>
    <label class="expiry-row"><i data-lucide="calendar-days"></i><span><strong>Invitation Expiry</strong><small>The link will expire after the selected period.</small></span><select name="expiry"><option>7 Days</option><option>14 Days</option><option>30 Days</option></select></label>
    <p class="demo-note" id="inviteSummary"><i data-lucide="info"></i><span>The invitation will be prepared for <strong>${client.email}</strong> with access to <b>0 projects</b>. No email will be sent in this demo.</span></p>
    <footer class="drawer-footer"><a class="button secondary" href="${pageUrl(3, "details.html", `?id=${encodeURIComponent(client.id)}`)}">Cancel</a><button class="button primary" type="submit"><i data-lucide="send"></i><span>Send Invitation</span></button></footer>
    <label class="visually-hidden"><input name="email" type="email" value="${client.email}" required></label>
  `;
}

form.addEventListener("change", updateSummary);
document.querySelector("#projectSearch")?.addEventListener("input", (event) => {
  const q = event.target.value.toLowerCase();
  form.querySelectorAll(".share-project").forEach((row) => row.hidden = !row.textContent.toLowerCase().includes(q));
});
function updateSummary() {
  const count = form.querySelectorAll("input[name='projects']:checked").length;
  const output = document.querySelector("#inviteSummary");
  if (output && client) {
    output.replaceChildren();
    const icon = document.createElement("i");
    icon.dataset.lucide = "info";
    const span = document.createElement("span");
    const strong = document.createElement("strong");
    strong.textContent = form.elements.email.value;
    const bold = document.createElement("b");
    bold.textContent = `${count} projects`;
    span.append("The invitation will be prepared for ", strong, " with access to ", bold, ". No email will be sent in this demo.");
    output.append(icon, span);
  }
  refreshIcons();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!client) {
    return;
  }
  const data = new FormData(form);
  const projectIds = Array.from(form.querySelectorAll("input[name='projects']:checked")).map((option) => option.value);
  if (!data.get("email").trim() || projectIds.length === 0) {
    showToast("Add an email and at least one allowed project.");
    return;
  }
  const permissions = Array.from(form.querySelectorAll(".permission-list input:checked")).map((input) => input.closest("label").childNodes[2].textContent.trim());
  createInvitation(client.id, projectIds, data.get("email").trim(), Number.parseInt(data.get("expiry"), 10), permissions);
  showToast("Demo invitation prepared. No email was sent.");
  window.setTimeout(() => {
    window.location.href = pageUrl(3, "details.html", `?id=${encodeURIComponent(client.id)}`);
  }, 500);
});

refreshIcons();
updateSummary();
