/* ========================================
   NOTIFICATIONS
   Bell menu: sample items stored per user, All / Unread tabs and
   "Mark all as read".
======================================== */

import { store } from "../core/storage.js";
import { isApiMode, call } from "../api/client.js";


/* ----------------------------------------
   Notifications (sample items, stored per user)
---------------------------------------- */

const SAMPLE_NOTICES = [
    { id: "n1", text: "Hana Fouad commented on \u201cFinalize the UI for Account Settings\u201d.", time: "5 min ago", href: "../tasks/index.html", read: false },
    { id: "n2", text: "\u201cIntegrate user preferences with API\u201d is due today.", time: "1 hour ago", href: "../tasks/index.html?filter=progress", read: false },
    { id: "n3", text: "Omar Said joined your workspace.", time: "Yesterday", href: "../team/index.html", read: false }
];

/* Richer notification list used by the redesigned shell (title, detail, icon, day group). */
const RICH_NOTICES = [
    { id: "r1", kind: "task", group: "Today", title: "New task assigned", text: "You were assigned to Integrate user preferences with API", time: "10 min ago", href: "../tasks/index.html", read: false },
    { id: "r2", kind: "comment", group: "Today", title: "Mentioned in a comment", text: "Hana Fouad mentioned you in \u201cFinalize the UI for Account Settings\u201d.", time: "1 hr ago", href: "../tasks/index.html", read: false },
    { id: "r3", kind: "review", group: "Today", title: "Deliverable review requested", text: "TaskFlow Web App \u00B7 Version 2", time: "3 hr ago", href: "../projects/index.html", read: false },
    { id: "r4", kind: "status", group: "Yesterday", title: "Project status updated", text: "TaskFlow Web App moved to In Progress.", time: "Yesterday", href: "../projects/index.html", read: true }
];

const NOTICE_ICONS = {
    task: '<rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8.5 12.3 2.4 2.4 4.6-5" />',
    comment: '<path d="M4 5.5h16v10.5H9.5L5 19.5V16H4Z" />',
    review: '<path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 12.5 9 5 9-5" /><path d="m3 16.5 9 5 9-5" />',
    status: '<path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 4v4.5h-4.5" />'
};


function formatNoticeTime(iso) {
    if (!iso) return "";
    const diffMs = Date.now() - Date.parse(iso);
    if (Number.isNaN(diffMs)) return "";
    const mins = Math.max(0, Math.round(diffMs / 60000));
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours} hr ago`;
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function noticeKindAndHref(type) {
    const t = String(type || "").toLowerCase();
    if (t.includes("comment")) return { kind: "comment", href: "../tasks/index.html" };
    if (t.includes("deliverable") || t.includes("review") || t.includes("change")) return { kind: "review", href: "../clients/index.html" };
    if (t.includes("project") || t.includes("workspace") || t.includes("invit")) return { kind: "status", href: "../projects/index.html" };
    return { kind: "task", href: "../tasks/index.html" };
}

function mapApiNotice(n) {
    const { kind, href } = noticeKindAndHref(n.type);
    const createdAt = n.createdAt ? new Date(n.createdAt) : null;
    const isToday = createdAt && createdAt.toDateString() === new Date().toDateString();
    return {
        id: n.id,
        kind,
        group: isToday ? "Today" : "Earlier",
        title: n.title || "Notification",
        text: n.body || n.message || "",
        time: formatNoticeTime(n.createdAt),
        href: n.linkUrl || href,
        read: Boolean(n.isRead || n.readAt),
        apiBacked: true
    };
}

export function initNotifications(context) {
    const list = document.querySelector("#notifications-list");

    if (!list) {
        return;
    }

    const apiMode = isApiMode();
    const rich = Boolean(document.querySelector("[data-notice-tabs]"));
    const key = rich ? `notices-v3:${context.email}` : `notices:${context.email}`;
    const dot = document.querySelector("#notifications-button .tf-icon-trigger__dot");
    const empty = document.querySelector("#notifications-empty");
    const readAll = document.querySelector("#notifications-read-all");
    const count = document.querySelector("#notifications-count");
    const tabs = [...document.querySelectorAll("[data-notice-tabs] [data-filter]")];
    const source = rich ? RICH_NOTICES : SAMPLE_NOTICES;
    let notices = apiMode ? [] : (store.get(key) || source.map((notice) => ({ ...notice })));
    let filter = "all";

    const buildSimpleItem = (notice) => {
        const item = document.createElement("li");
        const link = document.createElement("a");
        const text = document.createElement("span");
        const time = document.createElement("span");

        link.className = `tf-notice${notice.read ? "" : " tf-notice--unread"}`;
        link.href = notice.href;
        text.textContent = notice.text || notice.title;
        time.className = "tf-notice__time";
        time.textContent = notice.time;
        link.append(text, time);
        link.addEventListener("click", () => {
            notice.read = true;
            if (apiMode && notice.apiBacked) call((api) => api.notifications.markRead(notice.id)).catch(() => {});
            else store.set(key, notices);
        });
        item.append(link);

        return item;
    };

    const buildRichItem = (notice) => {
        const link = document.createElement("a");
        const safeKind = NOTICE_ICONS[notice.kind] ? notice.kind : "task";

        link.className = `tf-notice tf-notice--rich${notice.read ? "" : " tf-notice--unread"}`;
        link.href = notice.href;
        link.innerHTML = `
            <span class="tf-notice__icon tf-notice__icon--${safeKind}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NOTICE_ICONS[safeKind]}</svg></span>
            <span class="tf-notice__body"><strong></strong><small></small></span>
            <span class="tf-notice__meta"><time></time><i class="tf-notice__dot" aria-hidden="true"></i></span>`;
        link.querySelector("strong").textContent = notice.title;
        link.querySelector("small").textContent = notice.text;
        link.querySelector("time").textContent = notice.time;
        link.addEventListener("click", () => {
            notice.read = true;
            if (apiMode && notice.apiBacked) call((api) => api.notifications.markRead(notice.id)).catch(() => {});
            else store.set(key, notices);
        });

        return link;
    };

    const renderRich = (visible) => {
        const groups = [...new Set(visible.map((notice) => notice.group))];

        list.replaceChildren(
            ...groups.map((name) => {
                const section = document.createElement("section");
                const heading = document.createElement("h3");

                heading.className = "tf-notice-group";
                heading.textContent = name;
                section.append(heading, ...visible.filter((notice) => notice.group === name).map(buildRichItem));

                return section;
            })
        );
    };

    const render = () => {
        const unread = notices.filter((notice) => !notice.read).length;
        const visible = rich && filter === "unread" ? notices.filter((notice) => !notice.read) : notices;

        if (dot) dot.hidden = unread === 0;
        if (readAll) readAll.hidden = unread === 0;
        if (empty) empty.hidden = visible.length > 0;

        if (count) {
            count.textContent = `${unread} unread`;
            count.hidden = unread === 0;
        }

        if (rich) {
            renderRich(visible);
        } else {
            list.replaceChildren(...visible.map(buildSimpleItem));
        }
    };

    tabs.forEach((tab) => {
        tab.addEventListener("click", (event) => {
            event.stopPropagation();
            filter = tab.dataset.filter;
            tabs.forEach((other) => other.setAttribute("aria-selected", String(other === tab)));
            render();
        });
    });

    readAll?.addEventListener("click", async (event) => {
        event.stopPropagation();
        notices.forEach((notice) => {
            notice.read = true;
        });
        if (apiMode) {
            await call((api) => api.notifications.markAllRead()).catch(() => {});
        } else {
            store.set(key, notices);
        }
        render();
    });

    render();

    if (apiMode) {
        call((api) => api.notifications.list({ page: 1, pageSize: 20 }))
            .then((result) => {
                notices = (result?.items ?? []).map(mapApiNotice);
                render();
            })
            .catch(() => {});
    }
}
