/* ========================================
   APP SHELL
   Entry point for every app page that has the sidebar + topbar
   layout. The behaviour itself lives in small modules:

   js/shell/account-context.js  access guard + account data and rendering
   js/shell/menus.js            topbar dropdowns and sign out
   js/shell/sidebar.js          mobile drawer, "Switch Workspace" shortcut
   js/shell/search.js           topbar search results
   js/shell/notifications.js    bell menu
   js/shell/theme-toggle.js     light / dark switch
======================================== */

import { initStickyTopbar } from "../shell/sticky-topbar.js";
import { getSession, revalidateSession } from "../services/auth-service.js";
import { getAccountContext, redirectIfNotAllowed, renderAccount } from "../shell/account-context.js";
import { initMenus, initSignOut } from "../shell/menus.js";
import { initDrawer, initWorkspaceShortcut } from "../shell/sidebar.js";
import { initSearch } from "../shell/search.js";
import { initNotifications } from "../shell/notifications.js";
import { initThemeToggle } from "../shell/theme-toggle.js";
import { initSampleDataBanner } from "../shell/sample-data-banner.js";
import { confirmDialog } from "../modules/modal-manager.js";

/* Classic (non-module) page scripts reach the styled confirm window through this bridge. */
window.tfConfirm = confirmDialog;

export { getAccountContext, renderAccount };


/**
 * Call first on every app page. Returns the account context,
 * or null while redirecting away.
 */
export function initAppShell() {
    const session = getSession();

    if (redirectIfNotAllowed(session)) {
        return null;
    }

    const context = getAccountContext();

    renderAccount(context);
    initMenus();
    initDrawer();
    initSearch(context);
    initThemeToggle();
    initNotifications(context);
    initSignOut();
    initWorkspaceShortcut();
    initSampleDataBanner();
    initStickyTopbar();

    /* API mode: confirm the cookie is still valid and refresh the cached account.
       An expired session is redirected by the API client (see api/client.js). */
    revalidateSession().catch(() => { /* offline: keep showing the cached account */ });

    return context;
}
