/* ========================================
   THEME TOGGLE
   Light / dark switch in the topbar (when the page has one).
======================================== */

import { saveTheme } from "../modules/theme.js";


/* ----------------------------------------
   Light / dark toggle (topbar)
---------------------------------------- */

function syncThemeToggle(button) {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";

    button.setAttribute("aria-pressed", String(isDark));
    button.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
}


export function initThemeToggle() {
    const button = document.querySelector("#theme-toggle");

    if (!button) {
        return;
    }

    syncThemeToggle(button);

    button.addEventListener("click", () => {
        const isDark = document.documentElement.getAttribute("data-theme") === "dark";

        saveTheme(isDark ? "light" : "dark");
        syncThemeToggle(button);

        /* Keep the Preferences form in step when it is open. */
        const themeRadio = document.querySelector(`input[name="theme"][value="${isDark ? "light" : "dark"}"]`);

        if (themeRadio) {
            themeRadio.checked = true;
        }
    });
}
