const SIDEBAR_ITEM_ORDER = new Map([
    ["dashboard", 0],
    ["projects", 1],
    ["tasks", 2],
    ["calendar", 3],
    ["time-tracking", 4],
    ["team", 5],
    ["reports", 6],
    ["gantt", 7],
    ["milestones", 8],
    ["settings", 9]
]);

function getSidebarItemKey(item) {
    const link = item.querySelector("a[href]");
    const href = link?.getAttribute("href")?.toLowerCase() || "";
    const label = item.textContent.replace(/\s+/g, " ").trim().toLowerCase();

    if (href.includes("/dashboard/") || label === "overview" || label === "dashboard") return "dashboard";
    if (href.includes("/projects/") || label === "projects") return "projects";
    if (href.includes("/tasks/") || label === "tasks") return "tasks";
    if (href.includes("/calendar/") || label === "calendar") return "calendar";
    if (href.includes("/time-tracking/") || label === "time tracking") return "time-tracking";
    if (href.includes("/team/") || label === "team") return "team";
    if (href.includes("/reports/") || label === "reports") return "reports";
    if (href.includes("/gantt/") || label === "gantt" || label.includes("project scheduling")) return "gantt";
    if (href.includes("/scheduling/milestones") || label === "milestones") return "milestones";
    if (href.includes("/settings/") || label === "settings") return "settings";

    return null;
}

function getActiveSidebarItem(pathname) {
    if (pathname.includes("/time-tracking/")) return "time-tracking";
    if (pathname.includes("/calendar/")) return "calendar";
    if (pathname.includes("/scheduling/milestones")) return "milestones";
    if (pathname.includes("/gantt/") || pathname.includes("/scheduling/dependencies")) return "gantt";
    if (pathname.includes("/reports/")) return "reports";

    return null;
}

function normalizeSidebar(nav) {
    const items = Array.from(nav.children).filter((item) => item.tagName === "LI");
    const sortableItems = [];

    items.forEach((item, index) => {
        const label = item.textContent.replace(/\s+/g, " ").trim().toLowerCase();
        const link = item.querySelector("a[href]");
        const href = link?.getAttribute("href")?.toLowerCase() || "";

        if (href.includes("/workspaces/") || label === "clients" || label === "create workspace") {
            item.remove();
            return;
        }

        const key = getSidebarItemKey(item);
        const labelElement = link?.querySelector("span");

        if (key === "dashboard" && labelElement && labelElement.textContent.trim() === "Overview") {
            labelElement.textContent = "Dashboard";
        }

        sortableItems.push({
            item,
            order: SIDEBAR_ITEM_ORDER.get(key) ?? SIDEBAR_ITEM_ORDER.size + index
        });
    });

    sortableItems
        .sort((left, right) => left.order - right.order)
        .forEach(({ item }) => nav.append(item));

    const activeKey = getActiveSidebarItem(window.location.pathname.toLowerCase());

    nav.querySelectorAll('[aria-current="page"]').forEach((item) => item.removeAttribute("aria-current"));
    nav.querySelectorAll(".active").forEach((item) => item.classList.remove("active"));

    if (activeKey) {
        const activeItem = Array.from(nav.children).find((item) => getSidebarItemKey(item) === activeKey);
        const activeLink = activeItem?.querySelector("a");

        if (activeLink) {
            activeLink.setAttribute("aria-current", "page");
            activeLink.classList.add("active");
        }
    }
}

document.querySelectorAll(".ahd-sidebar-nav, .tf-unified-sidebar .tf-sidebar__nav").forEach(normalizeSidebar);
