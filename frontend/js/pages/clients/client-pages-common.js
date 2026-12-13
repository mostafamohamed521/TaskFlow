function renderSidebar(activeName = "Clients") {
  const items = [
    ["house", "Overview"],
    ["layers-3", "Projects"],
    ["square-check-big", "Tasks"],
    ["calendar-days", "Calendar"],
    ["clock-3", "Time Tracking"],
    ["users", "Team"],
    ["users-round", "Clients"],
    ["chart-no-axes-column-increasing", "Reports"],
    ["settings", "Settings"],
  ];
  const nav = document.querySelector("#sidebarNav");
  if (!nav) {
    return;
  }
  nav.innerHTML = items
    .map(
      ([icon, label]) =>
        `<button class="nav-item${label === activeName ? " active" : ""}" type="button" data-nav="${label}"${label === activeName ? ' aria-current="page"' : ""}><i data-lucide="${icon}"></i><span>${label}</span></button>`,
    )
    .join("");
  bindNavigation();
}

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons({ attrs: { "aria-hidden": "true" } });
  }
}

function showToast(message) {
  const region = document.querySelector("#toastRegion");
  if (!region) {
    return;
  }
  const toast = document.createElement("div");
  toast.className = "toast";
  const icon = document.createElement("i");
  icon.dataset.lucide = "circle-check";
  const span = document.createElement("span");
  span.textContent = message;
  toast.append(icon, span);
  region.append(toast);
  refreshIcons();
  window.setTimeout(() => toast.remove(), 3200);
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

function initials(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function renderProjectPicker(projects, selected = []) {
  return `<div class="project-picker"><div class="project-chips"></div><details><summary><i data-lucide="search"></i>Search and select projects...<i data-lucide="chevron-down"></i></summary><div class="project-picker-options"><label class="project-picker-search"><i data-lucide="search"></i><input type="search" placeholder="Search projects..."></label>${projects.map((project) => `<label class="project-option"><input type="checkbox" name="projects" value="${project}" ${selected.includes(project) ? "checked" : ""}><span>${project}</span></label>`).join("")}</div></details></div>`;
}
document.addEventListener("change", (event) => {
  if (event.target.matches(".project-picker input[name='projects']")) refreshProjectChips(event.target.closest(".project-picker"));
  if (event.target.matches(".project-picker-search input")) {
    const query = event.target.value.toLowerCase();
    event.target.closest(".project-picker-options").querySelectorAll(".project-option").forEach((row) => row.hidden = !row.textContent.toLowerCase().includes(query));
  }
});
document.addEventListener("click", (event) => {
  const remove = event.target.closest("[data-remove-project]");
  if (!remove) return;
  const picker = remove.closest(".project-picker");
  const checkbox = Array.from(picker.querySelectorAll("input[name='projects']")).find((input) => input.value === remove.dataset.removeProject);
  if (checkbox) { checkbox.checked = false; refreshProjectChips(picker); }
});
function refreshProjectChips(picker) {
  if (!picker) return;
  const host = picker.querySelector(".project-chips");
  host.replaceChildren(...Array.from(picker.querySelectorAll("input[name='projects']:checked")).map((input) => {
    const chip = document.createElement("span");
    chip.textContent = input.value;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.removeProject = input.value;
    btn.setAttribute("aria-label", `Remove ${input.value}`);
    btn.textContent = "×";
    chip.append(btn);
    return chip;
  }));
}

var numberedPageNames = {
  1: "01-clients-list.html",
  2: "02-add-client.html",
  3: "03-client-details.html",
  4: "04-edit-client.html",
  5: "05-invite-client.html",
};

function pageUrl(screenNumber, legacyFile, query) {
  var suffix = query || "";
  if (window.location.pathname.indexOf("/screens/") !== -1) {
    return numberedPageNames[screenNumber] + suffix;
  }
  return legacyFile + suffix;
}

function bindNavigation() {
  var nav = document.querySelector("#sidebarNav");
  if (!nav) return;
  nav.querySelectorAll("[data-nav]").forEach(function (button) {
    button.addEventListener("click", function () {
      if (button.dataset.nav === "Clients") {
        window.location.href = pageUrl(1, "index.html");
      } else {
        showToast(button.dataset.nav + " is not included in this phase.");
      }
      closeDrawer();
    });
  });
}

function openDrawer() {
  var sidebar = document.querySelector("#primarySidebar");
  var overlay = document.querySelector("#sidebarOverlay");
  var toggle = document.querySelector("#menuToggle");
  if (!sidebar || !overlay || !toggle) return;
  sidebar.classList.add("open");
  overlay.classList.add("open");
  toggle.setAttribute("aria-expanded", "true");
  toggle.setAttribute("aria-label", "Close navigation");
  document.body.classList.add("drawer-open");
  var firstLink = sidebar.querySelector(".nav-item");
  if (firstLink) firstLink.focus();
}

function closeDrawer() {
  var sidebar = document.querySelector("#primarySidebar");
  var overlay = document.querySelector("#sidebarOverlay");
  var toggle = document.querySelector("#menuToggle");
  if (!sidebar || !overlay || !toggle) return;
  sidebar.classList.remove("open");
  overlay.classList.remove("open");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Open navigation");
  document.body.classList.remove("drawer-open");
}

function bindMobileNavigation() {
  var toggle = document.querySelector("#menuToggle");
  var overlay = document.querySelector("#sidebarOverlay");
  if (toggle) toggle.addEventListener("click", function () {
    var sidebar = document.querySelector("#primarySidebar");
    if (sidebar && sidebar.classList.contains("open")) closeDrawer();
    else openDrawer();
  });
  if (overlay) overlay.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeDrawer();
  });
  window.addEventListener("resize", function () {
    if (!window.matchMedia("(max-width: 900px)").matches) closeDrawer();
  });
}

window.TaskFlowCommon = {
  renderSidebar: renderSidebar,
  refreshIcons: refreshIcons,
  showToast: showToast,
  formatDate: formatDate,
  initials: initials,
  renderProjectPicker: renderProjectPicker,
  refreshProjectChips: refreshProjectChips,
  pageUrl: pageUrl,
  bindMobileNavigation: bindMobileNavigation,
};

if (!document.querySelector("#clientsTableBody")) {
  bindMobileNavigation();
}
