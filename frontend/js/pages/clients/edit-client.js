var getClient = window.TaskFlowClients.getClient;
var archiveClient = window.TaskFlowClients.archiveClient;
var restoreClient = window.TaskFlowClients.restoreClient;
var projects = window.TaskFlowClients.projects;
var updateClient = window.TaskFlowClients.updateClient;
var refreshIcons = window.TaskFlowCommon.refreshIcons;
var renderSidebar = window.TaskFlowCommon.renderSidebar;
var showToast = window.TaskFlowCommon.showToast;
var pageUrl = window.TaskFlowCommon.pageUrl;
var renderProjectPicker = window.TaskFlowCommon.renderProjectPicker;

renderSidebar();
const id = new URLSearchParams(window.location.search).get("id") || "cli-1";
const client = getClient(id);
const form = document.querySelector("#editClientForm");

if (!client) {
  form.innerHTML = `<h2>Client not found</h2><a class="button secondary" href="index.html">Back</a>`;
} else {
  form.innerHTML = `
    <section class="drawer-section"><h2><i data-lucide="user-round"></i>Contact Information</h2><div class="drawer-grid">
      ${field("Full Name", "name", client.name, true)}${field("Job Title or Role", "jobTitle", client.jobTitle)}
      ${field("Email Address", "email", client.email, true)}${field("Phone Number", "phone", client.phone)}
    </div></section>
    <section class="drawer-section"><h2><i data-lucide="building-2"></i>Business Information</h2><div class="drawer-grid"><div class="field-span">${field("Company / Business Name", "company", client.company, true)}</div><div class="field-span">${field("Notes", "notes", client.notes || "Long-term client. Focus on timely reviews and high-quality deliverables.")}</div></div></section>
    <section class="drawer-section"><h2><i data-lucide="folder"></i>Linked Projects (${client.projects.length})</h2>${renderProjectPicker(projects, client.projects)}</section>
    <p class="demo-note"><i data-lucide="info"></i><span><strong>Important</strong><br>Updating client information won’t change any existing portal account or invitations.</span></p>
    <footer class="drawer-footer"><button class="button ${client.status === "archived" ? "restore" : "danger"}" type="button" id="archiveClientButton"><i data-lucide="${client.status === "archived" ? "rotate-ccw" : "trash-2"}"></i><span>${client.status === "archived" ? "Restore Client" : "Archive Client"}</span></button><span class="footer-spacer"></span><a class="button secondary" href="${pageUrl(3, "details.html", `?id=${encodeURIComponent(client.id)}`)}">Cancel</a><button class="button primary" type="submit"><i data-lucide="check"></i><span>Save Changes</span></button></footer>
  `;
  window.TaskFlowCommon.refreshProjectChips(form.querySelector(".project-picker"));
}

function field(label, name, value, required = false) {
  const control = name === "notes" ? `<textarea name="${name}" rows="2">${value}</textarea>` : `<input name="${name}" value="${value}" ${required ? "required" : ""}>`;
  return `<label class="form-field"><span>${label}${required ? " <b>*</b>" : " <em>(optional)</em>"}</span><span class="input-with-icon"><i data-lucide="${name === "email" ? "mail" : name === "phone" ? "phone" : name === "company" ? "building" : name === "notes" ? "notebook-pen" : "user-round"}"></i>${control}</span><small class="field-error"></small></label>`;
}

document.addEventListener("click", (event) => {
  if (event.target.closest("#archiveClientButton") && client) {
    if (client.status === "archived") {
      restoreClient(client.id);
      showToast("Client restored.");
      window.location.href = pageUrl(3, "details.html", `?id=${encodeURIComponent(client.id)}`);
    } else if (window.confirm("Archive this client?")) {
      archiveClient(client.id);
      window.location.href = pageUrl(1, "index.html");
    }
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!client) {
    return;
  }
  const data = new FormData(form);
  if (!data.get("name").trim() || !data.get("company").trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.get("email"))) {
    showToast("Complete the required fields with a valid email.");
    return;
  }
  const selectedProjects = Array.from(form.querySelectorAll("input[name='projects']:checked")).map((option) => option.value);
  updateClient(client.id, {
    name: data.get("name").trim(),
    company: data.get("company").trim(),
    email: data.get("email").trim(),
    phone: data.get("phone").trim() || "-",
    jobTitle: data.get("jobTitle").trim(),
    notes: data.get("notes").trim(),
    projects: selectedProjects,
  });
  showToast("Client changes saved.");
  window.setTimeout(() => {
    window.location.href = pageUrl(3, "details.html", `?id=${encodeURIComponent(client.id)}`);
  }, 500);
});

refreshIcons();
