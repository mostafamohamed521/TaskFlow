import { escapeHtml } from "../core/html.js";
/* ========================================
   APP TOPBAR (single source)
   Same markup and classes as the Overview page topbar, plus
   optional breadcrumbs. A page needs an empty
   <header class="tf-topbar" id="app-topbar"></header> and a call
   to renderAppTopbar() BEFORE initAppShell().

   Every page using this lives in pages/app/<folder>/.
======================================== */

const ROOT = "../../../";

const HOME_ICON = `<path d="M3.5 11 12 4l8.5 7" /><path d="M5.5 9.5V20h13V9.5" /><path d="M10 20v-5.5h4V20" />`;


function svg(inner) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}


/** items: [{ label, href, icon?: "home" }], the last one is the current page. */
function renderBreadcrumbs(items) {
    if (items.length === 0) {
        return "";
    }

    const list = items.map((item, index) => {
        if (index === items.length - 1) {
            return `<li><span aria-current="page">${escapeHtml(item.label)}</span></li>`;
        }

        if (item.icon === "home") {
            return `<li><a href="${escapeHtml(item.href)}" aria-label="${escapeHtml(item.label)}">${svg(HOME_ICON)}</a></li>`;
        }

        return `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`;
    });

    return `<nav class="tf-breadcrumbs" aria-label="Breadcrumb"><ol>${list.join("")}</ol></nav>`;
}


function renderTopbarHtml(breadcrumbs) {
    return `
        <button
            class="tf-icon-trigger tf-topbar__menu-button"
            type="button"
            id="sidebar-toggle"
            aria-controls="app-sidebar"
            aria-expanded="false"
            aria-label="Open navigation"
        >
            ${svg(`<path d="M4 7h16M4 12h16M4 17h16" />`)}
        </button>

        ${renderBreadcrumbs(breadcrumbs)}

        <form class="tf-search" id="app-search" role="search">
            <label class="tf-visually-hidden" for="app-search-input">Search settings</label>
            <svg class="tf-search__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20.5 20.5-4.5-4.5" />
            </svg>

            <input
                id="app-search-input"
                class="tf-search__input"
                type="search"
                name="query"
                placeholder="Search projects, tasks..."
                autocomplete="off"
                list="app-search-suggestions"
            />

            <datalist id="app-search-suggestions">
                <option value="Profile"></option>
                <option value="Security"></option>
                <option value="Change Password"></option>
                <option value="Change Email"></option>
                <option value="Preferences"></option>
                <option value="Theme"></option>
                <option value="Notifications"></option>
                <option value="Account Management"></option>
                <option value="Data &amp; Privacy"></option>
            </datalist>
        </form>

        <div class="tf-topbar__actions">
            <button
                class="tf-icon-trigger"
                type="button"
                id="notifications-button"
                aria-haspopup="true"
                aria-expanded="false"
                aria-controls="notifications-menu"
                aria-label="Notifications"
            >
                ${svg(`<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z" /><path d="M10 20.5a2 2 0 0 0 4 0" />`)}
            </button>

            <div class="tf-menu" id="notifications-menu" hidden>
                <div class="tf-menu__header">
                    <p class="tf-menu__title">Notifications</p>
                </div>

                <p class="tf-menu__empty">You&rsquo;re all caught up. New activity will appear here.</p>
            </div>

            <span class="tf-topbar__divider" aria-hidden="true"></span>

            <button
                class="tf-avatar-button"
                type="button"
                id="profile-menu-button"
                aria-haspopup="true"
                aria-expanded="false"
                aria-controls="profile-menu"
                aria-label="Open profile menu"
            >
                <span class="tf-avatar" data-shell="avatar">U</span>
                ${svg(`<path d="m6 9 6 6 6-6" />`)}
            </button>

            <div class="tf-menu" id="profile-menu" hidden>
                <div class="tf-menu__header">
                    <p class="tf-menu__title" data-shell="name">User</p>
                    <p class="tf-menu__subtitle" data-shell="email"></p>
                </div>

                <a class="tf-menu__item" href="${ROOT}pages/app/settings/profile.html">
                    ${svg(`<circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-3.6 3.7-5.5 7.5-5.5s6.7 1.9 7.5 5.5" />`)}
                    My Profile
                </a>

                <a class="tf-menu__item" href="${ROOT}pages/app/settings/account.html">
                    ${svg(`<path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 12.5 9 5 9-5" /><path d="m3 16.5 9 5 9-5" />`)}
                    Account Management
                </a>

                <button class="tf-menu__item tf-menu__item--danger" type="button" id="sign-out-button">
                    ${svg(`<path d="M10 3.5H5.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2H10" /><path d="M20.5 12h-11" /><path d="m16.5 8 4 4-4 4" />`)}
                    Sign Out
                </button>
            </div>
        </div>`;
}


/**
 * Fills <header class="tf-topbar" id="app-topbar"></header>.
 * Call before initAppShell().
 */
export function renderAppTopbar({ breadcrumbs = [] } = {}) {
    const topbar = document.querySelector("#app-topbar");

    if (!topbar) {
        return;
    }

    topbar.innerHTML = renderTopbarHtml(breadcrumbs);
}