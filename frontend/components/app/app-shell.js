/**
 * TaskFlow — App Shell behavior (shared): mobile drawer, demo navigation,
 * workspace/role switcher, header popovers.
 * Page code passes callbacks; this module never touches task data.
 */

import { showToast } from "./toast.js";

const ROLE_META = {
    owner: { pill: "Freelancer", label: "Role: Workspace Owner" },
    member: { pill: "Member", label: "Role: Team Member" },
    viewer: { pill: "Viewer", label: "Role: Client / Viewer" }
};

function getShellElements() {
    return {
        sidebar: document.getElementById("appSidebar"),
        sidebarBackdrop: document.getElementById("sidebarBackdrop"),
        mobileMenuBtn: document.getElementById("mobileMenuBtn"),
        workspaceSwitcherBtn: document.getElementById("workspaceSwitcherBtn"),
        workspacePopover: document.getElementById("workspacePopover"),
        workspacePlanBadge: document.getElementById("workspacePlanBadge"),
        activeRoleSummary: document.getElementById("activeRoleSummary"),
        notificationBtn: document.getElementById("notificationBtn"),
        notificationPopover: document.getElementById("notificationPopover"),
        userMenuBtn: document.getElementById("userMenuBtn"),
        userMenuPopover: document.getElementById("userMenuPopover"),
        resetDemoDataBtn: document.getElementById("resetDemoDataBtn")
    };
}

function closeSidebar(els) {
    els.sidebar.classList.remove("is-open");
    els.sidebarBackdrop.classList.remove("is-open");
    els.mobileMenuBtn.setAttribute("aria-expanded", "false");
}

function closeAllPopovers(els) {
    els.workspacePopover.hidden = true;
    els.workspaceSwitcherBtn.setAttribute("aria-expanded", "false");
    els.notificationPopover.hidden = true;
    els.notificationBtn.setAttribute("aria-expanded", "false");
    els.userMenuPopover.hidden = true;
    els.userMenuBtn.setAttribute("aria-expanded", "false");
}

function togglePopover(els, popover, trigger) {
    const willOpen = popover.hidden;

    closeAllPopovers(els);
    popover.hidden = !willOpen;
    trigger.setAttribute("aria-expanded", String(willOpen));
}

function bindMobileDrawer(els) {
    els.mobileMenuBtn.addEventListener("click", () => {
        const isOpen = els.sidebar.classList.toggle("is-open");

        els.sidebarBackdrop.classList.toggle("is-open", isOpen);
        els.mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
    });

    els.sidebarBackdrop.addEventListener("click", () => {
        closeSidebar(els);
    });
}

function bindDemoNavigation(els) {
    document.querySelectorAll("[data-nav-item]").forEach((link) => {
        link.addEventListener("click", (event) => {
            event.preventDefault();

            const section = link.dataset.navItem;

            closeSidebar(els);

            if (section === "Tasks") {
                showToast("Currently viewing Tasks / Archived Tasks (Module 13/13).");
                return;
            }

            showToast(`Demo route link to "${section}" \u2014 active view is Archived Tasks.`);
        });
    });
}

function bindRoleSwitcher(els, onRoleChange) {
    document.querySelectorAll("[data-role-select]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const selectedRole = btn.dataset.roleSelect;
            const roleMeta = ROLE_META[selectedRole];

            document.querySelectorAll("[data-role-select]").forEach((item) => {
                item.classList.toggle("is-selected", item.dataset.roleSelect === selectedRole);
            });

            els.workspacePlanBadge.textContent = roleMeta.pill;
            els.activeRoleSummary.textContent = roleMeta.label;
            els.workspacePopover.hidden = true;
            els.workspaceSwitcherBtn.setAttribute("aria-expanded", "false");

            onRoleChange(selectedRole, roleMeta.label);
        });
    });
}

function bindPopovers(els, onResetDemo) {
    els.workspaceSwitcherBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        togglePopover(els, els.workspacePopover, els.workspaceSwitcherBtn);
    });

    els.notificationBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        togglePopover(els, els.notificationPopover, els.notificationBtn);
    });

    els.userMenuBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        togglePopover(els, els.userMenuPopover, els.userMenuBtn);
    });

    els.resetDemoDataBtn.addEventListener("click", () => {
        closeAllPopovers(els);
        onResetDemo();
    });

    document.addEventListener("click", (event) => {
        if (!event.target.closest(".header-right") && !event.target.closest(".sidebar-footer")) {
            closeAllPopovers(els);
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") {
            return;
        }

        closeAllPopovers(els);
        els.sidebar.classList.remove("is-open");
        els.sidebarBackdrop.classList.remove("is-open");
    });
}

export function initAppShell({ onRoleChange, onResetDemo }) {
    const els = getShellElements();

    bindMobileDrawer(els);
    bindDemoNavigation(els);
    bindRoleSwitcher(els, onRoleChange);
    bindPopovers(els, onResetDemo);
}
