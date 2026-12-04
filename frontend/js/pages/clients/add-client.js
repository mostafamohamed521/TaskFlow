var addClient = window.TaskFlowClients.addClient;
var projects = window.TaskFlowClients.projects;
var refreshIcons = window.TaskFlowCommon.refreshIcons;
var renderSidebar = window.TaskFlowCommon.renderSidebar;
var showToast = window.TaskFlowCommon.showToast;
var pageUrl = window.TaskFlowCommon.pageUrl;
var renderProjectPicker = window.TaskFlowCommon.renderProjectPicker;

renderSidebar();
const form = document.querySelector("#createClientForm");
form.innerHTML = `
  <section class="drawer-section"><h2><i data-lucide="user-round"></i>Contact Information</h2><div class="drawer-grid">
    ${field("Full Name", "name", "text", "Rachel Coleman", true)}
    ${field("Job Title or Role", "jobTitle", "text", "Marketing Director")}
    ${field("Email Address", "email", "email", "rachel.coleman@example.com", true)}
    ${field("Phone Number", "phone", "tel", "+20 111 456 7788")}
  </div></section>
  <section class="drawer-section"><h2><i data-lucide="building-2"></i>Business Information</h2><div class="drawer-grid"><div class="field-span">${field("Company / Business Name", "company", "text", "BrightWave Studio", true)}</div><div class="field-span">${field("Notes", "notes", "text", "Primary point of contact for the website redesign and ongoing marketing work.")}</div></div></section>
  <section class="drawer-section"><h2><i data-lucide="folder"></i>Linked Projects</h2><label class="form-field"><span>Linked Projects (optional)</span>${renderProjectPicker(projects, projects.slice(0,2))}</label><small class="drawer-help"><i data-lucide="info"></i> Link one or more projects from this workspace. You can update this later.</small></section>
  <p class="demo-note"><i data-lucide="info"></i><span><strong>Creating a client contact does not automatically send a portal invitation.</strong><br>You can invite this client to a project portal later, if needed.</span></p>
  <label class="invite-later"><input name="inviteLater" type="checkbox"><span><strong>Invite to portal later</strong><small>Portal invitation is a separate step after the client is created.</small></span></label>
  <footer class="drawer-footer"><a class="button secondary" href="01-clients-list.html">Cancel</a><button class="button primary" type="submit"><i data-lucide="plus"></i><span>Save Client</span></button></footer>
`;
window.TaskFlowCommon.refreshProjectChips(form.querySelector(".project-picker"));

function field(label, name, type, placeholder, required = false) {
  const control = name === "notes" ? `<textarea name="${name}" rows="2">${placeholder}</textarea>` : `<input name="${name}" type="${type}" ${required ? "required" : ""} value="${placeholder}">`;
  return `<label class="form-field"><span>${label}${required ? " <b>*</b>" : " <em>(optional)</em>"}</span><span class="input-with-icon"><i data-lucide="${name === "email" ? "mail" : name === "phone" ? "phone" : name === "company" ? "building" : name === "notes" ? "notebook-pen" : "user-round"}"></i>${control}</span><small class="field-error"></small></label>`;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const name = data.get("name").trim();
  const email = data.get("email").trim();
  const company = data.get("company").trim();
  if (!name || !email || !company || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showToast("Complete the required fields with a valid email.");
    return;
  }
  const selectedProjects = Array.from(form.querySelectorAll("input[name='projects']:checked")).map((option) => option.value);
  const client = addClient({
    name,
    email,
    company,
    phone: data.get("phone").trim() || "-",
    jobTitle: data.get("jobTitle").trim() || "Business Client",
    notes: data.get("notes").trim(),
    relationship: data.get("relationship"),
    projects: selectedProjects,
  });
  showToast("Client contact created successfully.");
  window.setTimeout(() => {
    window.location.href = pageUrl(3, "details.html", `?id=${encodeURIComponent(client.id)}`);
  }, 500);
});

refreshIcons();
