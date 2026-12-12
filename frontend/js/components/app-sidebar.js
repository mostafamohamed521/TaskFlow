/* ========================================
   APP SIDEBAR (single source)
   The logo, the navigation and the workspace card are
   written here once. A page only needs an empty
   <aside id="app-sidebar" data-active="..."> and a call
   to renderAppSidebar() BEFORE initAppShell(), because
   the shell attaches the menus to the buttons rendered here.

   Markup and classes are the same as the Overview page,
   so app-shell.css styles it without changes.

   Every page using this lives in pages/app/<folder>/,
   three levels below frontend/, hence ROOT.
======================================== */

const ROOT = "../../../";

const LOGO_MARK = `${ROOT}public/assets/branding/logo-mark.png`;
const LOGO_FULL = `${ROOT}public/assets/branding/taskflow-gradient-lockup.png`;


const NAV_ITEMS = [
    {
        "key": "dashboard",
        "label": "Overview",
        "href": "../../../pages/app/dashboard/index.html",
        "icon": "<path d=\"M3.5 11 12 4l8.5 7\" /><path d=\"M5.5 9.5V20h13V9.5\" /><path d=\"M10 20v-5.5h4V20\" />"
    },
    {
        "key": "projects",
        "label": "Projects",
        "href": "../../../pages/app/projects/index.html",
        "icon": "<path d=\"m12 3 9 5-9 5-9-5Z\" /><path d=\"m3 12.5 9 5 9-5\" /><path d=\"m3 16.5 9 5 9-5\" />"
    },
    {
        "key": "workspaces",
        "label": "Workspace",
        "href": "../../../pages/app/workspaces/index.html",
        "icon": "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\" /><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\" /><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\" /><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\" />"
    },
    {
        "key": "tasks",
        "label": "Tasks",
        "href": "../../../pages/app/tasks/index.html",
        "icon": "<rect x=\"3.5\" y=\"3.5\" width=\"17\" height=\"17\" rx=\"3\" /><path d=\"m8 12.3 3 3 5.5-6\" />"
    },
    {
        "key": "calendar",
        "label": "Calendar",
        "href": "../../../pages/app/calendar/index.html",
        "icon": "<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"2.5\" /><path d=\"M3.5 10h17\" /><path d=\"M8 3v4M16 3v4\" />"
    },
    {
        "key": "time-tracking",
        "label": "Time Tracking",
        "href": "../../../pages/app/time-tracking/index.html",
        "icon": "<circle cx=\"12\" cy=\"13.5\" r=\"7.5\" /><path d=\"M12 9.5v4l2.5 1.5\" /><path d=\"M9.5 2.5h5\" />"
    },
    {
        "key": "team",
        "label": "Team",
        "href": "../../../pages/app/team/index.html",
        "icon": "<circle cx=\"9\" cy=\"8\" r=\"3.5\" /><path d=\"M2.5 20c.6-3.4 3-5.3 6.5-5.3s5.9 1.9 6.5 5.3\" /><path d=\"M16 4.6a3.5 3.5 0 0 1 0 6.8\" /><path d=\"M18 14.9c2 .6 3.2 2.2 3.5 5.1\" />"
    },
    {
        "key": "clients",
        "label": "Clients",
        "href": "../../../pages/app/clients/index.html",
        "icon": "<rect x=\"3\" y=\"7\" width=\"18\" height=\"13\" rx=\"2.5\" /><path d=\"M8.5 7V5.5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2V7\" /><path d=\"M3 12.5h18\" /><path d=\"M10.5 12.5v2h3v-2\" />"
    },
    {
        "key": "reports",
        "label": "Reports",
        "href": "../../../pages/app/reports/index.html",
        "icon": "<path d=\"M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z\" /><path d=\"M14 3v5h5\" /><path d=\"M9 17v-2M12 17v-4M15 17v-6\" />"
    },
    {
        "key": "settings",
        "label": "Settings",
        "href": "../../../pages/app/settings/profile.html",
        "icon": "<circle cx=\"12\" cy=\"12\" r=\"3\" /><path d=\"M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z\" />"
    }
];


function svg(inner) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}


function renderNavItem(item, activeKey) {
    const current = item.key === activeKey ? ' aria-current="page"' : "";

    return `
            <li>
                <a class="tf-sidebar__link" href="${item.href}"${current}>
                    ${svg(item.icon)}
                    <span>${item.label}</span>
                </a>
            </li>`;
}


function renderBrandHtml() {
    return `
        <a class="tf-sidebar__brand" href="${ROOT}index.html" aria-label="TaskFlow home">
            <img class="tf-brand-lockup" src="${LOGO_FULL}" width="2172" height="724" alt="" />
        </a>`;
}


/** Keeps the browser tab icon the same as the logo mark on every page using the sidebar. */
function setFavicon() {
    let link = document.querySelector('link[rel="icon"]');

    if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.append(link);
    }

    link.type = "image/png";
    link.href = LOGO_MARK;
}


function renderSidebarHtml(activeKey) {
    return `
        ${renderBrandHtml()}

        <nav class="tf-sidebar__menu" aria-label="Main navigation">
            <ul class="tf-sidebar__nav dashboard-nav">${NAV_ITEMS.map((item) => renderNavItem(item, activeKey)).join("")}
            </ul>
        </nav>
        <div class="tf-sidebar__footer">
            <strong>TaskFlow</strong>
            <span>Work Smarter<br>Together</span>
        </div>
        <span class="tf-visually-hidden" id="workspaceName"></span>
        <span class="tf-visually-hidden" id="userName"></span>`;
}


/**
 * Fills <aside id="app-sidebar" data-active="time-tracking"></aside>.
 * Call before initAppShell().
 */
export function renderAppSidebar() {
    setFavicon();

    const sidebar = document.querySelector("[data-unified-sidebar]");

    if (!sidebar) {
        return;
    }

    sidebar.classList.add("tf-unified-sidebar");
    sidebar.innerHTML = renderSidebarHtml(["gantt", "milestones"].includes(sidebar.dataset.active) ? "calendar" : sidebar.dataset.active);
}

if (document.querySelector("[data-unified-sidebar]")) {
    renderAppSidebar();
}