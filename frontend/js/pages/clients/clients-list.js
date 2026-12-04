var addClient = window.TaskFlowClients.addClient;
var archiveClient = window.TaskFlowClients.archiveClient;
var restoreClient = window.TaskFlowClients.restoreClient;
var clients = window.TaskFlowClients.clients;
var projects = window.TaskFlowClients.projects;
var pageUrl = window.TaskFlowCommon.pageUrl;

const state = {
  search: "",
  status: "all",
  relationship: "all",
  project: "all",
  sortKey: "createdAt",
  sortDirection: "desc",
  page: 1,
  pageSize: 10,
};

const tableBody = document.querySelector("#clientsTableBody");
const searchInput = document.querySelector("#clientSearch");
const statusFilter = document.querySelector("#statusFilter");
const relationshipFilter = document.querySelector("#relationshipFilter");
const projectFilter = document.querySelector("#projectFilter");
const pageSize = document.querySelector("#pageSize");
const modal = document.querySelector("#addClientModal");
const form = document.querySelector("#addClientForm");
const cardList = document.querySelector("#clientCardList");
const sidebar = document.querySelector("#primarySidebar");
const sidebarOverlay = document.querySelector("#sidebarOverlay");
const menuToggle = document.querySelector("#menuToggle");

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons({
      attrs: {
        "aria-hidden": "true",
      },
    });
  }
}

function initials(name) {
  const known = { "cli-1": "NS", "cli-2": "RB", "cli-3": "GD", "cli-4": "DG", "cli-5": "LM", "cli-6": "PC", "cli-7": "BW", "cli-8": "TM" };
  if (known[clients.find((client) => client.name === name)?.id]) return known[clients.find((client) => client.name === name).id];
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatDate(value) {
  if (!value) {
    return "-";
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function statusLabel(status) {
  if (status === "active") {
    return "Active";
  }
  if (status === "invited") {
    return "Invited";
  }
  return "Archived";
}

function getFilteredClients() {
  const query = state.search.trim().toLowerCase();
  let result = clients.filter((client) => {
    const matchesSearch =
      !query ||
      client.name.toLowerCase().includes(query) ||
      client.company.toLowerCase().includes(query) ||
      client.email.toLowerCase().includes(query);
    const matchesStatus = state.status === "all" || client.status === state.status;
    const matchesRelationship =
      state.relationship === "all" || client.relationship === state.relationship;
    const matchesProject =
      state.project === "all" || client.projects.includes(state.project);
    return matchesSearch && matchesStatus && matchesRelationship && matchesProject;
  });

  result = [...result].sort((a, b) => {
    const left = a[state.sortKey] || "";
    const right = b[state.sortKey] || "";
    const comparison = String(left).localeCompare(String(right));
    return state.sortDirection === "asc" ? comparison : -comparison;
  });

  return result;
}

function renderTable() {
  const filtered = getFilteredClients();
  const totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
  state.page = Math.min(state.page, totalPages);
  const start = (state.page - 1) * state.pageSize;
  const visible = filtered.slice(start, start + state.pageSize);

  tableBody.innerHTML = visible
    .map(
      (client) => `
        <tr>
          <td>
            <div class="client-cell">
              <span class="client-avatar" data-tone="${client.tone}">${initials(client.name)}</span>
              <span class="client-copy">
                <strong>${client.name}</strong>
                <span>${client.company}</span>
              </span>
            </div>
          </td>
          <td>
            <div class="contact-copy">
              <span class="contact-row"><i data-lucide="mail"></i><strong>${client.email}</strong></span>
              <span class="contact-row"><i data-lucide="phone"></i><strong>${client.phone}</strong></span>
            </div>
          </td>
          <td>
            <span class="project-count"><i data-lucide="folder"></i>${client.projects.length} ${client.projects.length === 1 ? "Project" : "Projects"}</span>
          </td>
          <td><span class="status ${client.status}">${statusLabel(client.status)}</span></td>
          <td>${formatDate(client.createdAt)}</td>
          <td>${formatDate(client.lastActivity)}</td>
          <td>
            <div class="row-actions">
              <button class="row-action" type="button" data-view-client="${client.id}" aria-label="View ${client.name}">
                <i data-lucide="eye"></i>
              </button>
              <button class="row-action" type="button" data-mail-client="${client.id}" aria-label="Email ${client.name}">
                <i data-lucide="mail"></i>
              </button>
              <button class="row-action" type="button" data-edit-client="${client.id}" aria-label="Edit ${client.name}">
                <i data-lucide="pencil"></i>
              </button>
              <div class="row-menu">
                <button class="row-action" type="button" data-menu-client="${client.id}" aria-label="More actions for ${client.name}">
                  <i data-lucide="ellipsis-vertical"></i>
                </button>
                <div class="row-menu-panel">
                  <button type="button" data-edit-client="${client.id}"><i data-lucide="pencil"></i>Edit Client</button>
                  <button type="button" data-invite-client="${client.id}"><i data-lucide="send"></i>Invite to Portal</button>
                  ${client.status === "archived" ? `<button type="button" data-restore-client="${client.id}"><i data-lucide="rotate-ccw"></i>Restore Client</button>` : `<button type="button" data-archive-client="${client.id}"><i data-lucide="archive"></i>Archive Client</button>`}
                </div>
              </div>
            </div>
          </td>
        </tr>
      `,
    )
    .join("");

  cardList.innerHTML = visible
    .map(
      (client) => `
        <article class="client-card">
          <header class="client-card-header">
            <div class="client-card-identity">
              <span class="client-avatar" data-tone="${client.tone}">${initials(client.name)}</span>
              <span class="client-card-title">
                <strong>${client.name}</strong>
                <span>${client.company}</span>
              </span>
            </div>
            <span class="status ${client.status}">${statusLabel(client.status)}</span>
          </header>
          <div class="client-card-details">
            <div class="client-card-detail">
              <span>Email</span>
              <strong>${client.email}</strong>
            </div>
            <div class="client-card-detail">
              <span>Phone</span>
              <strong>${client.phone}</strong>
            </div>
            <div class="client-card-detail">
              <span>Linked projects</span>
              <strong>${client.projects.join(", ")}</strong>
            </div>
            <div class="client-card-detail">
              <span>Created</span>
              <strong>${formatDate(client.createdAt)}</strong>
            </div>
            <div class="client-card-detail full">
              <span>Last activity</span>
              <strong>${formatDate(client.lastActivity)}</strong>
            </div>
            <div class="client-card-actions full">
              <button class="row-action" type="button" data-view-client="${client.id}" aria-label="View ${client.name}">
                <i data-lucide="eye"></i>
              </button>
              <button class="row-action" type="button" data-mail-client="${client.id}" aria-label="Email ${client.name}">
                <i data-lucide="mail"></i>
              </button>
              <button class="row-action" type="button" data-edit-client="${client.id}" aria-label="Edit ${client.name}">
                <i data-lucide="pencil"></i>
              </button>
            </div>
          </div>
        </article>
      `,
    )
    .join("");

  const from = filtered.length === 0 ? 0 : start + 1;
  const to = Math.min(start + state.pageSize, filtered.length);
  document.querySelector("#resultsCount").textContent =
    `Showing ${from} - ${to} of ${filtered.length} clients`;

  document.querySelector("#clientCountBadge").textContent =
    `${filtered.length} ${filtered.length === 1 ? "Client" : "Clients"}`;
  document.querySelector("#totalClientsSummary").textContent = String(clients.length);
  document.querySelector("#activeClientsSummary").textContent =
    String(clients.filter((client) => client.status !== "invited").length);
  document.querySelector("#pendingInvitationsSummary").textContent =
    String(clients.filter((client) => client.status === "invited").length);

  renderPagination(totalPages);
  refreshIcons();
  bindRowActions();
}

function renderPagination(totalPages) {
  const pageNumbers = document.querySelector("#pageNumbers");
  pageNumbers.innerHTML = "";
  for (let page = 1; page <= totalPages; page += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `page-number${page === state.page ? " active" : ""}`;
    button.textContent = String(page);
    button.addEventListener("click", () => {
      state.page = page;
      renderTable();
    });
    pageNumbers.append(button);
  }
  document.querySelector("#previousPage").disabled = state.page === 1;
  document.querySelector("#nextPage").disabled = state.page === totalPages;
}

function populateProjects() {
  projectFilter.innerHTML =
    `<option value="all">All</option>` +
    projects
      .map((project) => `<option value="${project}">${project}</option>`)
      .join("");
}

function bindRowActions() {
  document.querySelectorAll("[data-view-client]").forEach((button) => {
    button.addEventListener("click", () => {
      window.location.href = pageUrl(3, "details.html", `?id=${encodeURIComponent(button.dataset.viewClient)}`);
    });
  });

  document.querySelectorAll("[data-mail-client]").forEach((button) => {
    button.addEventListener("click", () => {
      const client = clients.find((item) => item.id === button.dataset.mailClient);
      window.location.href = `mailto:${client.email}`;
    });
  });

  document.querySelectorAll("[data-menu-client]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      document.querySelectorAll(".row-menu.open").forEach((menu) => {
        if (menu !== button.closest(".row-menu")) {
          menu.classList.remove("open");
        }
      });
      button.closest(".row-menu").classList.toggle("open");
    });
  });

  document.querySelectorAll("[data-edit-client]").forEach((button) => {
    button.addEventListener("click", () => {
      window.location.href = pageUrl(4, "edit.html", `?id=${encodeURIComponent(button.dataset.editClient)}`);
    });
  });

  document.querySelectorAll("[data-invite-client]").forEach((button) => {
    button.addEventListener("click", () => {
      window.location.href = pageUrl(5, "invite.html", `?id=${encodeURIComponent(button.dataset.inviteClient)}`);
    });
  });

  document.querySelectorAll("[data-archive-client]").forEach((button) => {
    button.addEventListener("click", () => {
      const client = clients.find((item) => item.id === button.dataset.archiveClient);
      archiveClient(client.id);
      showToast(`${client.name} archived.`);
      renderTable();
      button.closest(".row-menu").classList.remove("open");
    });
  });

  document.querySelectorAll("[data-restore-client]").forEach((button) => {
    button.addEventListener("click", () => {
      const client = clients.find((item) => item.id === button.dataset.restoreClient);
      restoreClient(client.id);
      showToast(`${client.name} restored.`);
      renderTable();
    });
  });
}

function showToast(message) {
  const region = document.querySelector("#toastRegion");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `<i data-lucide="circle-check"></i><span>${message}</span>`;
  region.append(toast);
  refreshIcons();
  window.setTimeout(() => toast.remove(), 3200);
}

function openModal() {
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  form.querySelector("[name='name']").focus();
}

function closeModal() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  form.reset();
  form.querySelectorAll(".invalid").forEach((element) => element.classList.remove("invalid"));
  form.querySelectorAll(".field-error").forEach((element) => {
    element.textContent = "";
  });
}

function validateForm() {
  let valid = true;
  ["name", "email", "company"].forEach((fieldName) => {
    const input = form.elements[fieldName];
    const wrapper = input.closest(".input-with-icon");
    const error = input.closest(".form-field").querySelector(".field-error");
    let message = "";

    if (!input.value.trim()) {
      message = "This field is required.";
    } else if (fieldName === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value)) {
      message = "Enter a valid email address.";
    }

    if (message) {
      valid = false;
      wrapper.classList.add("invalid");
      error.textContent = message;
    } else {
      wrapper.classList.remove("invalid");
      error.textContent = "";
    }
  });
  return valid;
}

searchInput.addEventListener("input", () => {
  state.search = searchInput.value;
  state.page = 1;
  renderTable();
});

statusFilter.addEventListener("change", () => {
  state.status = statusFilter.value;
  state.page = 1;
  renderTable();
});

relationshipFilter.addEventListener("change", () => {
  state.relationship = relationshipFilter.value;
  state.page = 1;
  renderTable();
});

projectFilter.addEventListener("change", () => {
  state.project = projectFilter.value;
  state.page = 1;
  renderTable();
});

pageSize.addEventListener("change", () => {
  state.pageSize = Number(pageSize.value);
  state.page = 1;
  renderTable();
});

document.querySelector("#previousPage").addEventListener("click", () => {
  if (state.page > 1) {
    state.page -= 1;
    renderTable();
  }
});

document.querySelector("#nextPage").addEventListener("click", () => {
  const totalPages = Math.ceil(getFilteredClients().length / state.pageSize);
  if (state.page < totalPages) {
    state.page += 1;
    renderTable();
  }
});

document.querySelector("#resetFilters").addEventListener("click", () => {
  state.search = "";
  state.status = "all";
  state.relationship = "all";
  state.project = "all";
  state.page = 1;
  searchInput.value = "";
  statusFilter.value = "all";
  relationshipFilter.value = "all";
  projectFilter.value = "all";
  renderTable();
});

document.querySelectorAll(".sort-button").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.dataset.sort;
    if (state.sortKey === key) {
      state.sortDirection = state.sortDirection === "asc" ? "desc" : "asc";
    } else {
      state.sortKey = key;
      state.sortDirection = "asc";
    }
    state.page = 1;
    renderTable();
  });
});

document.querySelector("#addClientButton").addEventListener("click", openModal);
document.querySelectorAll("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", closeModal);
});

modal.addEventListener("click", (event) => {
  if (event.target === modal) {
    closeModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && modal.classList.contains("open")) {
    closeModal();
  } else if (event.key === "Escape" && sidebar.classList.contains("open")) {
    closeDrawer();
  }
});

document.addEventListener("click", () => {
  document.querySelectorAll(".row-menu.open").forEach((menu) => menu.classList.remove("open"));
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!validateForm()) {
    return;
  }

  const formData = new FormData(form);
  const selectedProjects = Array.from(
    form.querySelector("#modalProjectSelect").selectedOptions,
  ).map((option) => option.value);

  addClient({
    name: formData.get("name").trim(),
    company: formData.get("company").trim(),
    relationship: formData.get("relationship"),
    email: formData.get("email").trim(),
    phone: formData.get("phone").trim() || "-",
    jobTitle: formData.get("jobTitle").trim() || "Business Client",
    projects: selectedProjects,
  });

  closeModal();
  state.page = 1;
  renderTable();
  showToast("Client contact created successfully.");
});

document.querySelector("#exportButton").addEventListener("click", () => {
  const filtered = getFilteredClients();
  const rows = [
    ["Name", "Company", "Email", "Phone", "Status", "Projects", "Created At"],
    ...filtered.map((client) => [
      client.name,
      client.company,
      client.email,
      client.phone,
      statusLabel(client.status),
      client.projects.join(" | "),
      client.createdAt,
    ]),
  ];
  const csv = rows
    .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "taskflow-clients.csv";
  link.click();
  URL.revokeObjectURL(url);
  showToast("Client list exported as CSV.");
});

document.querySelectorAll("[data-nav]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!button.classList.contains("active")) {
      showToast(`${button.dataset.nav} is outside the current Stage 1 implementation.`);
    }
    if (window.matchMedia("(max-width: 900px)").matches) {
      closeDrawer();
    }
  });
});

function openDrawer() {
  sidebar.classList.add("open");
  sidebarOverlay.classList.add("open");
  menuToggle.setAttribute("aria-expanded", "true");
  menuToggle.setAttribute("aria-label", "Close navigation");
  document.body.classList.add("drawer-open");
  const firstNavItem = sidebar.querySelector(".nav-item");
  if (firstNavItem) {
    firstNavItem.focus();
  }
}

function closeDrawer() {
  sidebar.classList.remove("open");
  sidebarOverlay.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation");
  document.body.classList.remove("drawer-open");
}

menuToggle.addEventListener("click", () => {
  if (sidebar.classList.contains("open")) {
    closeDrawer();
  } else {
    openDrawer();
  }
});

sidebarOverlay.addEventListener("click", closeDrawer);

window.addEventListener("resize", () => {
  if (!window.matchMedia("(max-width: 900px)").matches) {
    closeDrawer();
  }
});

populateProjects();
renderTable();
refreshIcons();
