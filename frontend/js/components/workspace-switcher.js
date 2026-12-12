/* ========================================
   WORKSPACE SWITCHER
   Popup opened from the sidebar workspace card.
   - open / close (button, Escape, outside click)
   - search filter with an empty state
   - listbox keyboard support (arrows, Home, End, Enter, Space)
   - selection through workspace-context.js
======================================== */

import {
    getActiveWorkspace,
    getWorkspaceRoleLabel,
    getWorkspaceTypeLabel,
    getWorkspaces,
    setActiveWorkspace,
    syncWorkspacesFromApi
} from "../core/workspace-context.js";
import { isApiMode } from "../api/client.js";
import { renderAccount } from "../core/app-shell.js";
import { showToast } from "../modules/toast-manager.js";


const SVG_NS = "http://www.w3.org/2000/svg";

const ICONS = {
    briefcase: [
        { tag: "rect", attrs: { x: "3", y: "7", width: "18", height: "13", rx: "2.5" } },
        { tag: "path", attrs: { d: "M8.5 7V5.5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2V7" } },
        { tag: "path", attrs: { d: "M3 12.5h18" } },
        { tag: "path", attrs: { d: "M10.5 12.5v2h3v-2" } }
    ],
    users: [
        { tag: "circle", attrs: { cx: "9", cy: "8", r: "3.5" } },
        { tag: "path", attrs: { d: "M2.5 20c.6-3.4 3-5.3 6.5-5.3s5.9 1.9 6.5 5.3" } },
        { tag: "path", attrs: { d: "M16 4.6a3.5 3.5 0 0 1 0 6.8" } },
        { tag: "path", attrs: { d: "M18 14.9c2 .6 3.2 2.2 3.5 5.1" } }
    ],
    person: [
        { tag: "circle", attrs: { cx: "12", cy: "8", r: "4" } },
        { tag: "path", attrs: { d: "M4.5 20.5c.8-3.6 3.7-5.5 7.5-5.5s6.7 1.9 7.5 5.5" } }
    ],
    layers: [
        { tag: "path", attrs: { d: "m12 3 9 5-9 5-9-5Z" } },
        { tag: "path", attrs: { d: "m3 12.5 9 5 9-5" } },
        { tag: "path", attrs: { d: "m3 16.5 9 5 9-5" } }
    ],
    building: [
        { tag: "rect", attrs: { x: "5", y: "3", width: "14", height: "18", rx: "1.5" } },
        { tag: "path", attrs: { d: "M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4" } }
    ],
    check: [
        { tag: "path", attrs: { d: "m5.5 12.5 4.2 4.2L18.5 8" } }
    ],
    chevron: [
        { tag: "path", attrs: { d: "m9 5 7 7-7 7" } }
    ]
};

const ICON_BY_TYPE = {
    freelancer: "briefcase",
    company: "building",
    team: "layers",
    personal: "person"
};

const elements = {};
let query = "";


/* ----------------------------------------
   DOM helpers
---------------------------------------- */

function createIcon(name, className) {
    const svg = document.createElementNS(SVG_NS, "svg");

    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", name === "check" ? "2.6" : "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    if (className) {
        svg.setAttribute("class", className);
    }

    ICONS[name].forEach(({ tag, attrs }) => {
        const node = document.createElementNS(SVG_NS, tag);

        Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
        svg.append(node);
    });

    return svg;
}


function createOption(workspace, isActive) {
    const option = document.createElement("li");
    const tile = document.createElement("span");
    const text = document.createElement("span");
    const name = document.createElement("span");
    const meta = document.createElement("span");

    option.className = "tf-workspace-option";
    option.id = `workspace-option-${workspace.id}`;
    option.dataset.workspaceId = workspace.id;
    option.dataset.type = workspace.type;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", String(isActive));
    option.tabIndex = isActive ? 0 : -1;

    tile.className = "tf-workspace-option__icon";
    tile.append(createIcon(ICON_BY_TYPE[workspace.type] || "person"));

    name.className = "tf-workspace-option__name";
    name.textContent = workspace.name;

    meta.className = "tf-workspace-option__meta";
    meta.textContent = getWorkspaceTypeLabel(workspace.type);

    text.className = "tf-workspace-option__text";
    text.append(name, meta);

    const badge = document.createElement("span");
    const trailing = document.createElement("span");

    badge.className = "tf-workspace-option__badge";
    badge.textContent = isActive ? "Current" : getWorkspaceRoleLabel(workspace.role);

    trailing.className = isActive ? "tf-workspace-option__check" : "tf-workspace-option__arrow";
    trailing.append(createIcon(isActive ? "check" : "chevron"));

    option.append(tile, text, badge, trailing);

    return option;
}


/* ----------------------------------------
   Rendering
---------------------------------------- */

function matchesQuery(workspace) {
    const haystack = `${workspace.name} ${getWorkspaceTypeLabel(workspace.type)} ${getWorkspaceRoleLabel(workspace.role)}`;

    return haystack.toLowerCase().includes(query.trim().toLowerCase());
}


function renderList() {
    const active = getActiveWorkspace();
    const workspaces = getWorkspaces();
    const visible = workspaces.filter(matchesQuery);
    const hasNoWorkspaces = workspaces.length === 0;

    elements.count.textContent = String(workspaces.length);
    elements.list.replaceChildren(...visible.map((workspace) => createOption(workspace, workspace.id === active?.id)));

    /* Keep one option reachable with Tab even when the active one is filtered out. */
    const firstOption = elements.list.firstElementChild;

    if (firstOption && !elements.list.querySelector("[tabindex='0']")) {
        firstOption.tabIndex = 0;
    }

    elements.empty.textContent = hasNoWorkspaces
        ? "You have no workspaces yet. Create one to get started."
        : "No workspaces match your search.";
    elements.empty.hidden = visible.length > 0;
}


/* ----------------------------------------
   Open / close
---------------------------------------- */

function isOpen() {
    return !elements.menu.hidden;
}


/* Other topbar menus belong to the shell; hide them so only one popup shows. */
function closeShellMenus() {
    document.querySelectorAll("[aria-haspopup='true'][aria-expanded='true']").forEach((button) => {
        button.setAttribute("aria-expanded", "false");
        document.getElementById(button.getAttribute("aria-controls")).hidden = true;
    });
}


function openMenu() {
    closeShellMenus();

    query = "";
    elements.search.value = "";
    renderList();

    elements.menu.hidden = false;
    elements.trigger.setAttribute("aria-expanded", "true");
    /* Focus the dialog itself; the search field is the first Tab stop. */
    elements.menu.tabIndex = -1;
    elements.menu.focus();
}


function closeMenu({ returnFocus = false } = {}) {
    if (!isOpen()) {
        return;
    }

    elements.menu.hidden = true;
    elements.trigger.setAttribute("aria-expanded", "false");

    if (returnFocus) {
        elements.trigger.focus();
    }
}


/* ----------------------------------------
   Selection
---------------------------------------- */

function selectWorkspace(workspaceId) {
    const workspace = setActiveWorkspace(workspaceId);

    if (!workspace) {
        showToast("That workspace could not be found.", { type: "error" });

        return;
    }

    renderAccount();
    closeMenu({ returnFocus: true });
    elements.status.textContent = `Switched to ${workspace.name}.`;
}


function moveFocus(current, step) {
    const options = [...elements.list.querySelectorAll("[role='option']")];
    const index = options.indexOf(current);
    const next = options[Math.max(0, Math.min(options.length - 1, index + step))];

    if (!next) {
        return;
    }

    options.forEach((option) => {
        option.tabIndex = option === next ? 0 : -1;
    });
    next.focus();
}


/* ----------------------------------------
   Events
---------------------------------------- */

function handleListKeydown(event) {
    const option = event.target.closest("[role='option']");

    if (!option) {
        return;
    }

    const actions = {
        ArrowDown: () => moveFocus(option, 1),
        ArrowUp: () => moveFocus(option, -1),
        Home: () => moveFocus(option, -Infinity),
        End: () => moveFocus(option, Infinity),
        Enter: () => selectWorkspace(option.dataset.workspaceId),
        " ": () => selectWorkspace(option.dataset.workspaceId)
    };

    if (!actions[event.key]) {
        return;
    }

    event.preventDefault();
    actions[event.key]();
}


function handleSearchKeydown(event) {
    if (event.key === "ArrowDown") {
        event.preventDefault();
        elements.list.querySelector("[role='option']")?.focus();
    }
}


function bindEvents() {
    elements.trigger.addEventListener("click", () => {
        if (isOpen()) {
            closeMenu();

            return;
        }

        openMenu();
    });

    elements.search.addEventListener("input", () => {
        query = elements.search.value;
        renderList();
    });
    elements.search.addEventListener("keydown", handleSearchKeydown);

    elements.list.addEventListener("click", (event) => {
        const option = event.target.closest("[role='option']");

        if (option) {
            selectWorkspace(option.dataset.workspaceId);
        }
    });
    elements.list.addEventListener("keydown", handleListKeydown);

    elements.viewAll.addEventListener("click", () => {
        showToast("Workspace management is coming soon.");
    });

    document.addEventListener("click", (event) => {
        if (isOpen() && !event.target.closest("#workspace-menu, #workspace-menu-button")) {
            closeMenu();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && isOpen()) {
            closeMenu({ returnFocus: true });
        }
    });
}


/**
 * Wires the switcher markup that is already on the page.
 * Safe to call when the markup is missing.
 */
export function initWorkspaceSwitcher() {
    const trigger = document.querySelector("#workspace-menu-button");
    const menu = document.querySelector("#workspace-menu");

    if (!trigger || !menu || trigger.dataset.switcherReady === "true") {
        return;
    }

    trigger.dataset.switcherReady = "true";

    Object.assign(elements, {
        trigger,
        menu,
        count: menu.querySelector("#workspace-count"),
        search: menu.querySelector("#workspace-search"),
        list: menu.querySelector("#workspace-list"),
        empty: menu.querySelector("#workspace-empty"),
        viewAll: menu.querySelector("#workspace-view-all"),
        status: menu.querySelector("#workspace-status")
    });

    renderList();
    bindEvents();

    if (isApiMode()) {
        syncWorkspacesFromApi().then(() => {
            renderList();
            renderAccount();
        });
    }
}
