/**
 * TaskFlow — ARIA live toast notifications.
 * Requires <div id="toastRegion" aria-live="polite"> in the page.
 */

import { createSvgIcon } from "./svg-icon.js";

const TOAST_DURATION_MS = 4200;

export function showToast(message, isWarning = false) {
    const toastRegion = document.getElementById("toastRegion");

    if (!toastRegion) {
        return;
    }

    const toast = document.createElement("div");
    toast.className = `toast-item${isWarning ? " is-warning" : ""}`;
    toast.setAttribute("role", "status");

    const icon = createSvgIcon([
        { tag: "circle", attrs: { cx: "12", cy: "12", r: "10" } },
        { tag: "polyline", attrs: { points: "9 12 11 14 15 10" } }
    ], 18);
    icon.style.flexShrink = "0";
    icon.style.marginTop = "1px";

    const textSpan = document.createElement("span");
    textSpan.textContent = message;

    toast.appendChild(icon);
    toast.appendChild(textSpan);
    toastRegion.appendChild(toast);

    window.setTimeout(() => {
        toast.remove();
    }, TOAST_DURATION_MS);
}
