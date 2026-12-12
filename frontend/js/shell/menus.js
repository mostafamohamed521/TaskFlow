/* ========================================
   TOPBAR MENUS
   Opening and closing of the topbar dropdowns (account, notifications)
   and the sign-out action.
======================================== */

import { signOut } from "../services/auth-service.js";


/* ----------------------------------------
   Menus
---------------------------------------- */

export function closeAllMenus(except = null) {
    document.querySelectorAll("[aria-haspopup='true'][aria-expanded='true']").forEach((button) => {
        if (button === except) {
            return;
        }

        button.setAttribute("aria-expanded", "false");
        document.getElementById(button.getAttribute("aria-controls")).hidden = true;
    });
}


export function initMenus() {
    document.querySelectorAll("[aria-haspopup='true'][aria-controls]").forEach((button) => {
        const menu = document.getElementById(button.getAttribute("aria-controls"));

        button.addEventListener("click", (event) => {
            event.stopPropagation();

            const willOpen = menu.hidden;

            closeAllMenus(button);
            menu.hidden = !willOpen;
            button.setAttribute("aria-expanded", String(willOpen));

            if (willOpen) {
                menu.querySelector("a, button")?.focus();
            }
        });
    });

    document.addEventListener("click", (event) => {
        if (!event.target.closest(".tf-menu")) {
            closeAllMenus();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") {
            return;
        }

        const openButton = document.querySelector("[aria-haspopup='true'][aria-expanded='true']");

        closeAllMenus();
        openButton?.focus();
    });
}




export function initSignOut() {
    document.querySelector("#sign-out-button")?.addEventListener("click", async () => {
        await signOut();
        window.location.assign("../../auth/login.html");
    });
}
