/*
 * Keeps the active task / project when moving between the task sub-pages
 * (Details, Edit, Checklist, Comments, Attachments, Activity) and the breadcrumbs.
 * Applies to: links inside `.task-section-links` and links marked `data-keep-query`.
 *  - task pages get ?task=<id>&taskId=<id> (the live pages read `task`, the demo pages read `taskId`)
 *  - every link also keeps ?project=<id> when the current URL has one
 */
const TASK_PAGES = new Set(["details.html", "edit.html", "checklists.html", "comments.html", "attachments.html", "activity.html"]);

function apply() {
    const current = new URLSearchParams(location.search);
    const taskId = current.get("task") || current.get("taskId");
    const projectId = current.get("project");

    if (!taskId && !projectId) {
        return;
    }

    const links = document.querySelectorAll(".task-section-links a[href], a[data-keep-query][href]");

    for (const link of links) {
        const raw = link.getAttribute("href");

        if (!raw || raw.startsWith("#") || /^(https?:|mailto:|javascript:)/i.test(raw)) {
            continue;
        }

        const url = new URL(raw, location.href);
        const file = url.pathname.split("/").pop();

        if (taskId && TASK_PAGES.has(file)) {
            url.searchParams.set("task", taskId);
            url.searchParams.set("taskId", taskId);
        }

        if (projectId && !url.searchParams.has("project")) {
            url.searchParams.set("project", projectId);
        }

        link.setAttribute("href", `${raw.split(/[?#]/)[0]}${url.search}${url.hash}`);
    }
}

apply();
// Page scripts rebuild some crumbs after load; run again once they have settled.
window.addEventListener("load", () => setTimeout(apply, 0));
