/* ========================================
   SIDEBAR BEHAVIOUR
   Mobile drawer (open, close button, dimmed page, Escape) and the
   "Switch Workspace" shortcut in the account menu.
======================================== */

import { closeAllMenus } from "./menus.js";


/* ----------------------------------------
   Mobile drawer
---------------------------------------- */

export function initDrawer() {
    const app = document.querySelector(".tf-app");
    const toggle = document.querySelector("#sidebar-toggle");

    if (!app || !toggle) {
        return;
    }

    const setOpen = (isOpen) => {
        app.classList.toggle("tf-app--nav-open", isOpen);
        toggle.setAttribute("aria-expanded", String(isOpen));
        toggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
    };

    toggle.addEventListener("click", (event) => {
        event.stopPropagation();
        setOpen(!app.classList.contains("tf-app--nav-open"));
    });

    document.querySelector("#sidebar-close")?.addEventListener("click", () => setOpen(false));

    document.addEventListener("click", (event) => {
        if (app.classList.contains("tf-app--nav-open") && !event.target.closest(".tf-sidebar")) {
            setOpen(false);
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            setOpen(false);
        }
    });
}




export function initWorkspaceShortcut() {
    const shortcut = document.querySelector("#menu-switch-workspace");
    const trigger = document.querySelector("#workspace-menu-button");

    if (!shortcut || !trigger) {
        return;
    }

    shortcut.addEventListener("click", (event) => {
        event.stopPropagation();
        closeAllMenus();
        trigger.click();
    });
}
