var getClient = window.TaskFlowClients.getClient;
var invitations = window.TaskFlowClients.invitations;
var formatDate = window.TaskFlowCommon.formatDate;
var initials = window.TaskFlowCommon.initials;
var refreshIcons = window.TaskFlowCommon.refreshIcons;
var showToast = window.TaskFlowCommon.showToast;
var pageUrl = window.TaskFlowCommon.pageUrl;

const id = new URLSearchParams(window.location.search).get("id") || "cli-1";
const client = getClient(id);
const container = document.querySelector("#clientDetails");

if (!client) {
  container.innerHTML = `<section class="detail-card"><h1>Client not found</h1><p>This demo client does not exist.</p><a class="button primary" href="01-clients-list.html">Back to Clients</a></section>`;
} else {
  const projectInfo = {
    "Restaurant Website": ["Website redesign and online presence", "In Progress", "AR", "Ava Robinson", "Nov 6, 2026"],
    "Menu Design": ["Digital menu and print assets", "Completed", "MT", "Michael Turner", "Oct 28, 2026"],
    "Brand Identity": ["Logo, guidelines and brand assets", "In Progress", "DG", "Daniel Green", "Nov 10, 2026"],
  };
  const details = [
    ["Restaurant Website", "Website redesign and online presence", "In Progress", "AR", "Ava Robinson", "Nov 6, 2026"],
    ["Menu Design", "Digital menu and print assets", "Completed", "MT", "Michael Turner", "Oct 28, 2026"],
    ["Brand Identity", "Logo, guidelines and brand assets", "In Progress", "DG", "Daniel Green", "Nov 10, 2026"],
  ].filter((p) => client.projects.includes(p[0]));
  const person = client.id === "cli-1" ? "Ethan Harris" : (client.contactPerson || client.name);
  const title = client.id === "cli-1" ? "Operations Director" : (client.jobTitle || "Client Contact");
  const notes = client.notes || "Long-term client. Focus on timely reviews and high-quality deliverables.";
  const invited = invitations.some((item) => item.clientId === client.id && item.status === "pending");

  container.innerHTML = `
    <header class="details-heading"><h1>Client Details</h1><p>View client information, linked projects, deliverables and activity.</p></header>
    <section class="client-profile-strip"><span class="profile-avatar-large">${initials(client.name)}</span><div class="client-profile-copy"><h2>${client.name}</h2><span>${client.relationship === "corporate" ? "Corporate Client" : client.company}</span></div><span class="status ${client.status}">${client.status === "active" ? "● Active" : client.status === "invited" ? "● Invited" : "● Archived"}</span><div class="profile-strip-actions"><a class="button secondary" href="${pageUrl(4,"edit.html",`?id=${encodeURIComponent(client.id)}`)}"><i data-lucide="pencil"></i>Edit Client</a><a class="button primary" href="${pageUrl(5,"invite.html",`?id=${encodeURIComponent(client.id)}`)}"><i data-lucide="send"></i>Invite to Portal</a><button type="button" class="row-action" id="clientMore"><i data-lucide="ellipsis-vertical"></i></button></div></section>
    <div class="details-layout">
      <div class="details-left"><section class="detail-card contact-card"><h2><i data-lucide="user-round"></i>Contact Information</h2><dl>${detailRow("building", "Company", client.company)}${detailRow("user-round", "Contact Person", person)}${detailRow("mail", "Email", client.email)}${detailRow("phone", "Phone", client.phone)}${detailRow("briefcase-business", "Job Title", title)}</dl></section><section class="detail-card notes-card"><h2><i data-lucide="notebook-pen"></i>Notes <small>(internal)</small></h2><p>${notes}</p></section></div>
      <div class="details-right"><section class="detail-card portal-card"><div><h2><i data-lucide="laptop-minimal"></i>Portal Access</h2><span class="status ${invited ? "active" : "invited"}">${invited ? "Invited" : "Not Invited"}</span><p>${invited ? "An invitation is pending for this client." : "Client contact created; portal access requires an invitation."}</p></div><a class="button outline" href="${pageUrl(5,"invite.html",`?id=${encodeURIComponent(client.id)}`)}"><i data-lucide="send"></i>Invite Client</a></section>
      <section class="detail-card linked-projects"><header><h2><i data-lucide="folder"></i>Linked Projects (${details.length})</h2><button class="button outline" id="linkProject" type="button"><i data-lucide="plus"></i>Link Project</button></header><div class="project-table-wrap"><table class="detail-table"><thead><tr><th>Project</th><th>Phase</th><th>Project Lead</th><th>Linked On</th><th>Actions</th></tr></thead><tbody>${details.map((p)=>`<tr><td><strong>${p[0]}</strong><small>${p[1]}</small></td><td><span class="phase ${p[2] === "Completed" ? "complete" : "progress"}">${p[2]}</span></td><td><span class="lead-avatar">${p[3]}</span>${p[4]}</td><td><i data-lucide="calendar-days"></i>${p[5]}</td><td><button class="text-action" data-open-project="${p[0]}"><i data-lucide="external-link"></i>Open Project</button></td></tr>`).join("")}</tbody></table></div></section></div>
      <section class="detail-card deliverables-card"><nav class="detail-tabs"><button class="active" data-tab="deliverables"><i data-lucide="layers-3"></i>Deliverables</button><button data-tab="activity"><i data-lucide="activity"></i>Activity</button><button data-tab="invitations"><i data-lucide="mail"></i>Invitations</button></nav><div class="tab-panel" id="detailTabPanel"><h2>Deliverables (3)</h2><div class="deliverable-table-wrap"><table class="detail-table"><thead><tr><th>Deliverable</th><th>Project</th><th>Version</th><th>Status</th><th>Submitted On</th><th>Actions</th></tr></thead><tbody><tr><td>▧ &nbsp; Homepage Design</td><td>Restaurant Website</td><td>V2</td><td><span class="phase progress">Awaiting Review</span></td><td>Nov 11, 2026</td><td><button class="text-action demo-action">◉ View</button></td></tr><tr><td>▧ &nbsp; Menu Mockups</td><td>Menu Design</td><td>V1</td><td><span class="phase complete">Approved</span></td><td>Oct 30, 2026</td><td><button class="text-action demo-action">◉ View</button></td></tr><tr><td>▧ &nbsp; Brand Guidelines</td><td>Brand Identity</td><td>V1</td><td><span class="phase complete">Approved</span></td><td>Nov 9, 2026</td><td><button class="text-action demo-action">◉ View</button></td></tr></tbody></table></div></div></section>
      <section class="detail-card recent-activity"><h2><i data-lucide="clock-3"></i>Recent Activity</h2><ol><li><strong>Deliverable submitted: Homepage Design (V2)</strong><span>Nov 11, 2026 at 3:18 PM</span></li><li><strong>Project linked: Brand Identity</strong><span>Nov 10, 2026 at 11:27 AM</span></li><li><strong>Client created</strong><span>Nov 6, 2026 at 10:24 AM</span></li></ol></section>
    </div>`;

  function detailRow(icon, label, value) { return `<div class="detail-row"><i data-lucide="${icon}"></i><dt>${label}</dt><dd>${value}</dd></div>`; }
  container.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-tab]");
    if (tab) {
      container.querySelectorAll("[data-tab]").forEach((item) => item.classList.toggle("active", item === tab));
      const panel = document.querySelector("#detailTabPanel");
      panel.innerHTML = tab.dataset.tab === "deliverables" ? `<h2>Deliverables (3)</h2><p class="tab-note">Homepage Design, Menu Mockups and Brand Guidelines are available in the deliverables workspace.</p>` : tab.dataset.tab === "activity" ? `<h2>Client Activity</h2><p class="tab-note">Recent client events are shown in the activity timeline.</p>` : `<h2>Invitations</h2><p class="tab-note">${invited ? "A portal invitation is pending." : "No portal invitation has been sent."}</p>`;
    } else if (event.target.closest("#linkProject")) showToast("Project linking is a demo action on this screen.");
    else if (event.target.closest("[data-open-project], .demo-action, #clientMore")) showToast("This action is shown as a demo only.");
  });
}
function detailRow(icon, label, value) { return `<div class="detail-row"><i data-lucide="${icon}"></i><dt>${label}</dt><dd>${value}</dd></div>`; }
refreshIcons();
