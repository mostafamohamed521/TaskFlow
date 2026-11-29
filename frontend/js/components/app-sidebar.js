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

/* Official logo files: frontend/assets/images/logo/
   Change a path or the switch below and every page that uses this
   sidebar changes with it. */
const LOGO_MARK = `${ROOT}assets/images/logo/taskflow-mark.png`;
const LOGO_FULL = `${ROOT}assets/images/logo/taskflow-logo.png`;

/* false: the mark image + "TaskFlow" text (same layout as the other pages).
   true: the full logo image on its own. */
const USE_FULL_LOGO = false;


/* A module turns into a real link when its page exists.
   Add its key here when the page is built. */
const LIVE_KEYS = new Set([
    "dashboard",
    "calendar",
    "gantt",
    "milestones",
    "reports",
    "settings",
    "time-tracking"
]);

const NAV_ITEMS = [
    {
        key: "dashboard",
        label: "Dashboard",
        href: `${ROOT}pages/app/dashboard/index.html`,
        icon: `<path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" />`
    },
    {
        key: "projects",
        label: "Projects",
        href: `${ROOT}pages/app/projects/index.html`,
        icon: `<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />`
    },
    {
        key: "tasks",
        label: "Tasks",
        href: `${ROOT}pages/app/tasks/index.html`,
        icon: `<rect x="3" y="4" width="18" height="17" rx="2.5" /><path d="m7 9 1.5 1.5L11 8M13.5 9H17M7 15l1.5 1.5L11 14M13.5 15H17" />`
    },
    {
        key: "time-tracking",
        label: "Time Tracking",
        href: `${ROOT}pages/app/time-tracking/entries.html`,
        icon: `<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" />`
    },
    {
        key: "reports",
        label: "Reports",
        href: `${ROOT}pages/app/reports/index.html`,
        icon: `<path d="M5 20V14M12 20V8M19 20V4" />`
    },
    {
        key: "team",
        label: "Team",
        href: `${ROOT}pages/app/team/index.html`,
        icon: `<circle cx="9" cy="8" r="3.2" /><path d="M2.5 20c.4-3.2 2.7-5 6.5-5s6.1 1.8 6.5 5M16 5.3a3 3 0 0 1 0 5.7M18 15c2 .7 3.2 2.3 3.5 5" />`
    },
    {
        key: "calendar",
        label: "Calendar",
        href: `${ROOT}pages/app/calendar/index.html`,
        icon: `<rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4M7 13h2M12 13h2M7 17h2M12 17h2" />`
    },
    {
        key: "gantt",
        label: "Gantt",
        href: `${ROOT}pages/app/gantt/index.html`,
        icon: `<path d="M4 6h4M10 6h10M4 12h8M14 12h6M4 18h3M9 18h11" />`
    },
    {
        key: "milestones",
        label: "Milestones",
        href: `${ROOT}pages/app/scheduling/milestones.html`,
        icon: `<path d="M5 21V4M6 5h12l-3.5 4L18 13H6" />`
    },
    {
        key: "settings",
        label: "Settings",
        href: `${ROOT}pages/app/settings/profile.html`,
        icon: `<path d="M12 3.5 14 4l1.2 2.1 2.4.2 1.5 1.7-.7 2.3 1.1 2.1-.8 2.3-2.2.9-.8 2.2-2.3.8-2.1-1.1-2.3.7-1.7-1.5-.2-2.4L5 12l.5-2-1.2-2.1 1.5-1.7 2.4.2L10 4.2z" /><circle cx="12" cy="12" r="3" />`
    }
];


function svg(inner) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}


function renderNavItem(item, activeKey) {
    const isLive = LIVE_KEYS.has(item.key) && item.href;

    if (!isLive) {
        return `
            <li>
                <span class="tf-sidebar__link tf-sidebar__link--soon" aria-disabled="true">
                    ${svg(item.icon)}
                    <span>${item.label}</span>
                </span>
            </li>`;
    }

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
    if (USE_FULL_LOGO) {
        return `
        <a class="tf-sidebar__brand" href="${ROOT}index.html" aria-label="TaskFlow home">
            <img src="${LOGO_FULL}" alt="" />
        </a>`;
    }

    return `
        <a class="tf-sidebar__brand" href="${ROOT}index.html" aria-label="TaskFlow home">
            <img src="${LOGO_MARK}" width="50" height="60" alt="" />
            <span class="tf-sidebar__brand-copy" aria-hidden="true">
                <span class="tf-sidebar__brand-name">TaskFlow</span>
                <span class="tf-sidebar__tagline">Plan &middot; Organize &middot; Achieve</span>
            </span>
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
            <ul class="tf-sidebar__nav">${NAV_ITEMS.map((item) => renderNavItem(item, activeKey)).join("")}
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
    sidebar.innerHTML = renderSidebarHtml(sidebar.dataset.active || "");
}

if (document.querySelector("[data-unified-sidebar]")) {
    renderAppSidebar();
}