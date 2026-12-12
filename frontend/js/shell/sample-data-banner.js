/* ========================================
   SAMPLE DATA BANNER
   In API mode, the sign-in, onboarding, invitations and account settings
   talk to the real server, but the workspace screens (overview, projects,
   tasks, kanban, calendar, time tracking, reports, clients...) still show
   built-in sample data. This banner says so on those screens, so sample
   numbers are never mistaken for the user's real ones. Remove a path from
   LIVE_PATHS-style logic here as each screen gets connected.
======================================== */

import { isApiMode } from "../api/client.js";

/* Screens that already read and write real data. */
const CONNECTED_PATHS = ["/pages/app/settings/", "/pages/app/workspaces/", "/pages/app/projects/", "/pages/app/team/", "/pages/onboarding/", "/pages/app/tasks/index.html", "/pages/app/tasks/my-tasks.html", "/pages/app/tasks/create.html", "/pages/app/tasks/details.html", "/pages/app/tasks/checklists.html", "/pages/app/tasks/activity.html", "/pages/app/tasks/comments.html", "/pages/app/tasks/attachments.html", "/pages/app/tasks/edit.html", "/pages/app/tasks/archived.html", "/pages/app/tasks/templates.html", "/pages/app/kanban/board.html", "/pages/app/kanban/settings.html", "/pages/app/dashboard/", "/pages/app/time-tracking/", "/pages/app/reports/", "/pages/app/calendar/", "/pages/app/gantt/", "/pages/app/scheduling/dependencies.html", "/pages/app/scheduling/milestones.html", "/pages/app/clients/", "/pages/client-portal/"];


export function initSampleDataBanner() {
    if (!isApiMode() || document.querySelector("[data-sample-banner]")) {
        return;
    }

    if (CONNECTED_PATHS.some((path) => window.location.pathname.includes(path))) {
        return;
    }

    const main = document.querySelector("main") || document.body;
    const banner = document.createElement("div");

    banner.dataset.sampleBanner = "";
    banner.setAttribute("role", "note");
    banner.textContent = "Sample data: this screen is not connected to your TaskFlow server yet, so what you see here is not your real data.";
    banner.style.cssText = "margin:0 0 16px;padding:10px 14px;border:1px solid #E8C97A;border-radius:10px;background:#FFF7E0;color:#6B4E00;font-size:14px;line-height:1.4";

    main.prepend(banner);
}
