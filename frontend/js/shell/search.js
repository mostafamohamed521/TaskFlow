/* ========================================
   TOPBAR SEARCH
   Live results panel (projects, tasks, people, pages) with keyboard
   navigation, plus the old "jump to a page" fallback.
======================================== */

import { isApiMode, call } from "../api/client.js";
import { getActiveWorkspaceId } from "../core/workspace-context.js";
import { showToast } from "../modules/toast-manager.js";
import { dueText, loadWorkspace } from "../services/mock/mock-workspace-data-service.js";
import { closeAllMenus } from "./menus.js";


const SEARCH_TARGETS = [
    { words: ["overview", "dashboard", "home"], href: "../dashboard/index.html" },
    { words: ["project"], href: "../projects/index.html" },
    { words: ["task", "todo", "to do"], href: "../tasks/index.html" },
    { words: ["calendar", "due", "schedule"], href: "../calendar/index.html" },
    { words: ["time tracking", "timer", "hours"], href: "../time-tracking/index.html" },
    { words: ["team", "member", "invite"], href: "../team/index.html" },
    { words: ["report", "summary"], href: "../reports/index.html" },
    { words: ["profile", "name", "photo", "bio", "job", "phone", "location"], href: "../settings/profile.html" },
    { words: ["security", "password", "2fa", "two-factor", "session"], href: "../settings/security.html" },
    { words: ["email"], href: "../settings/security.html#change-email" },
    { words: ["preference", "theme", "dark", "language", "date", "time", "week", "view", "digest"], href: "../settings/preferences.html" },
    { words: ["notification", "alert", "push"], href: "../settings/notifications.html" },
    { words: ["privacy", "data", "export", "download"], href: "../settings/data-privacy.html" },
    { words: ["account", "delete", "ownership", "import"], href: "../settings/account.html" }
];



/* ----------------------------------------
   Search (jumps to the matching page)
---------------------------------------- */

function findSearchTarget(query) {
    const text = query.trim().toLowerCase();

    return SEARCH_TARGETS.find((target) => target.words.some((word) => text.includes(word)));
}


const PAGE_LABELS = [
    { label: "Overview", href: "../dashboard/index.html", words: ["overview", "dashboard", "home"] },
    { label: "Projects", href: "../projects/index.html", words: ["project"] },
    { label: "Tasks", href: "../tasks/index.html", words: ["task", "todo"] },
    { label: "Calendar", href: "../calendar/index.html", words: ["calendar", "schedule"] },
    { label: "Time Tracking", href: "../time-tracking/index.html", words: ["time tracking", "timer", "hours"] },
    { label: "Team", href: "../team/index.html", words: ["team", "member"] },
    { label: "Reports", href: "../reports/index.html", words: ["report"] },
    { label: "My Profile", href: "../settings/profile.html", words: ["profile", "photo", "bio"] },
    { label: "Security", href: "../settings/security.html", words: ["security", "password", "session"] },
    { label: "Preferences", href: "../settings/preferences.html", words: ["preference", "theme", "language"] },
    { label: "Notification Settings", href: "../settings/notifications.html", words: ["notification", "alert"] },
    { label: "Data & Privacy", href: "../settings/data-privacy.html", words: ["privacy", "export"] },
    { label: "Account Settings", href: "../settings/account.html", words: ["account", "delete"] }
];

const TASK_STATUS_LABELS = { done: "Completed", progress: "In Progress", todo: "To Do" };
const MAX_PROJECT_RESULTS = 3;
const MAX_TASK_RESULTS = 4;
const MAX_PEOPLE_RESULTS = 3;
const MAX_PAGE_RESULTS = 3;

const SEARCH_ICONS = {
    project: '<rect x="3" y="5" width="18" height="12" rx="2" /><path d="M8 21h8M12 17v4" />',
    task: '<rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8.5 12.3 2.4 2.4 4.6-5" />',
    person: '<circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-3.6 3.7-5.5 7.5-5.5s6.7 1.9 7.5 5.5" />',
    page: '<path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 20V5A1.5 1.5 0 0 1 7 3.5Z" /><path d="M14 3.5V8h4" />',
    arrow: '<path d="M4 12h16M14 6l6 6-6 6" />'
};


function svgIcon(path) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}


function buildSearchGroups(query, workspace, workspaceName) {
    const text = query.trim().toLowerCase();
    const matches = (value) => value.toLowerCase().includes(text);

    const projects = workspace.projects
        .filter((project) => matches(project.name) || matches(project.description || ""))
        .slice(0, MAX_PROJECT_RESULTS)
        .map((project) => ({
            kind: "project",
            title: project.name,
            meta: `${workspaceName} \u00B7 ${project.description || `${project.percent}% complete`}`,
            badge: "Project",
            href: "../projects/index.html"
        }));

    const tasks = workspace.tasks
        .filter((task) => matches(task.title))
        .slice(0, MAX_TASK_RESULTS)
        .map((task) => ({
            kind: "task",
            title: task.title,
            meta: `${TASK_STATUS_LABELS[task.status] || "Task"} \u00B7 Due ${dueText(task.due)}`,
            badge: "Task",
            done: task.status === "done",
            href: "../tasks/index.html"
        }));

    const people = (workspace.members || [])
        .filter((member) => matches(member.name) || matches(member.email))
        .slice(0, MAX_PEOPLE_RESULTS)
        .map((member) => ({ kind: "person", title: member.name, meta: member.email, badge: member.role, href: "../team/index.html" }));

    const pages = PAGE_LABELS
        .filter((page) => matches(page.label) || page.words.some((word) => text.includes(word)))
        .slice(0, MAX_PAGE_RESULTS)
        .map((page) => ({ kind: "page", title: page.label, meta: "Open page", badge: "Page", href: page.href }));

    return [
        { name: "Projects", items: projects },
        { name: "Tasks", items: tasks },
        { name: "People", items: people },
        { name: "Pages", items: pages }
    ].filter((group) => group.items.length > 0);
}


function renderSearchResults(body, groups) {
    body.replaceChildren();

    if (groups.length === 0) {
        const empty = document.createElement("p");

        empty.className = "tf-search-panel__empty";
        empty.textContent = "No results found. Try a project, task or page name.";
        body.append(empty);

        return;
    }

    groups.forEach((group) => {
        const section = document.createElement("section");
        const heading = document.createElement("h3");
        const count = document.createElement("span");

        section.className = "tf-search-group";
        heading.className = "tf-search-group__title";
        heading.textContent = group.name;
        count.className = "tf-search-group__count";
        count.textContent = `${group.items.length} ${group.items.length === 1 ? "result" : "results"}`;
        heading.append(count);
        section.append(heading);

        group.items.forEach((item) => {
            const link = document.createElement("a");

            link.className = "tf-search-result";
            link.href = item.href;
            link.dataset.kind = item.kind;
            link.innerHTML = `
                <span class="tf-search-result__icon${item.done ? " tf-search-result__icon--done" : ""}">${svgIcon(SEARCH_ICONS[item.kind])}</span>
                <span class="tf-search-result__text"><strong></strong><small></small></span>
                <span class="tf-search-result__badge"></span>
                <span class="tf-search-result__arrow">${svgIcon(SEARCH_ICONS.arrow)}</span>`;
            link.querySelector("strong").textContent = item.title;
            link.querySelector("small").textContent = item.meta;
            link.querySelector(".tf-search-result__badge").textContent = item.badge;
            section.append(link);
        });

        body.append(section);
    });
}


function hitToItem(hit) {
    const type = String(hit.type || "Task");
    const lower = type.toLowerCase();
    const kind = lower === "project" ? "project" : lower === "workspace" ? "page" : lower === "client" ? "person" : "task";
    const defaultHref = lower === "project" ? "../projects/index.html" : lower === "client" ? "../clients/index.html" : lower === "deliverable" ? "../clients/deliverables.html" : "../tasks/index.html";
    return {
        kind,
        title: hit.title || "",
        meta: hit.subtitle || type,
        badge: type,
        href: hit.url && hit.url.startsWith("/") ? `..${hit.url.replace(/^\/pages\/app/, "")}` : defaultHref
    };
}

function initSearchPanel(form, context) {
    const input = form.elements.query;
    const panel = form.querySelector("#search-results");
    const panelInput = form.querySelector("#search-panel-input");
    const body = form.querySelector("#search-results-body");
    const clear = form.querySelector("#app-search-clear");
    const viewAll = form.querySelector("#search-view-all");
    const apiMode = isApiMode();
    let workspace = { projects: [], tasks: [] };
    let searchTimer = null;

    if (!apiMode) {
        loadWorkspace(context).then((loaded) => {
            workspace = loaded;
            refresh();
        });
    }

    function results() {
        return [...body.querySelectorAll(".tf-search-result")];
    }

    function open() {
        closeAllMenus();
        panel.hidden = false;
        input.setAttribute("aria-expanded", "true");
    }

    function close() {
        panel.hidden = true;
        input.setAttribute("aria-expanded", "false");
    }

    function showGroups(groups) {
        renderSearchResults(body, groups);
        results()[0]?.classList.add("is-active");
        viewAll.hidden = groups.length === 0;
        viewAll.href = groups[0]?.items[0]?.href || viewAll.href;

        if (panel.hidden) {
            open();
        }
    }

    function refresh() {
        const query = input.value;

        clear.hidden = query === "";

        if (query.trim() === "") {
            close();

            return;
        }

        if (apiMode) {
            const trimmed = query.trim();
            const pageMatches = PAGE_LABELS
                .filter((page) => page.label.toLowerCase().includes(trimmed.toLowerCase()) || page.words.some((w) => trimmed.toLowerCase().includes(w)))
                .slice(0, MAX_PAGE_RESULTS)
                .map((page) => ({ kind: "page", title: page.label, meta: "Open page", badge: "Page", href: page.href }));
            const baseGroups = pageMatches.length ? [{ name: "Pages", items: pageMatches }] : [];

            showGroups(baseGroups);

            if (trimmed.length >= 2) {
                clearTimeout(searchTimer);
                searchTimer = setTimeout(async () => {
                    try {
                        const res = await call((api) => api.reports.search({ q: trimmed, workspaceId: getActiveWorkspaceId(), limit: 10 }));
                        if (input.value.trim() !== trimmed) return;
                        const grouped = new Map();
                        (res?.hits ?? []).forEach((h) => {
                            const key = String(h.type || "Results");
                            if (!grouped.has(key)) grouped.set(key, []);
                            grouped.get(key).push(hitToItem(h));
                        });
                        const liveGroups = [...grouped.entries()].map(([name, items]) => ({ name, items }));
                        showGroups([...liveGroups, ...baseGroups]);
                    } catch {
                        /* Keep page matches when offline/error */
                    }
                }, 150);
            }
            return;
        }

        const groups = buildSearchGroups(query, workspace, context.workspaceName);
        showGroups(groups);
    }

    function move(step) {
        const items = results();

        if (items.length === 0) {
            return;
        }

        const current = items.findIndex((item) => item.classList.contains("is-active"));
        const next = (current + step + items.length) % items.length;

        items.forEach((item) => item.classList.remove("is-active"));
        items[next].classList.add("is-active");
        items[next].scrollIntoView({ block: "nearest" });
    }

    input.addEventListener("input", () => {
        panelInput.value = input.value;
        refresh();
    });

    input.addEventListener("focus", () => {
        if (input.value.trim() !== "") {
            refresh();
        }
    });

    panelInput.addEventListener("input", () => {
        input.value = panelInput.value;
        refresh();
        panelInput.focus();
    });

    [input, panelInput].forEach((field) => {
        field.addEventListener("keydown", (event) => {
            if (event.key === "ArrowDown") {
                event.preventDefault();
                move(1);
            } else if (event.key === "ArrowUp") {
                event.preventDefault();
                move(-1);
            } else if (event.key === "Enter") {
                event.preventDefault();
                form.requestSubmit();
            } else if (event.key === "Escape") {
                close();
                input.focus();
            }
        });
    });

    clear.addEventListener("click", () => {
        input.value = "";
        panelInput.value = "";
        refresh();
        input.focus();
    });

    document.addEventListener("click", (event) => {
        if (!form.contains(event.target)) {
            close();
        }
    });

    panel.addEventListener("click", (event) => event.stopPropagation());

    form.addEventListener("submit", (event) => {
        const active = body.querySelector(".tf-search-result.is-active");

        if (active) {
            event.preventDefault();
            event.stopImmediatePropagation();
            window.location.assign(active.href);
        }
    }, true);

    // Typing in the topbar field also opens the panel when the shell loads with a value.
    panelInput.value = input.value;
}


export function initSearch(context) {
    const form = document.querySelector("#app-search");

    if (!form) {
        return;
    }

    if (form.querySelector("#search-results")) {
        initSearchPanel(form, context);
    }

    form.addEventListener("submit", (event) => {
        event.preventDefault();

        const query = form.elements.query.value;

        if (!query.trim()) {
            return;
        }

        const target = findSearchTarget(query);

        if (target) {
            window.location.assign(target.href);

            return;
        }

        showToast("No match found. Try Projects, Tasks, Calendar, Team, Reports or a setting name.");
    });
}
