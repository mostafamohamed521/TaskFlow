/**
 * TaskFlow — Task status badge (text + color, never color alone).
 */

export function getStatusBadgeClass(status) {
    switch (status) {
        case "Done":
            return "status-done";
        case "In Review":
            return "status-in-review";
        case "To Do":
            return "status-to-do";
        case "In Progress":
            return "status-in-progress";
        default:
            return "status-to-do";
    }
}

export function createStatusPill(statusText) {
    const badge = document.createElement("span");
    badge.className = `status-badge ${getStatusBadgeClass(statusText)}`;
    badge.textContent = statusText;
    return badge;
}
