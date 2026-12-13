/* API mode only. Several screens (time tracking, reports, calendar, Gantt, scheduling) carry hand-written header and
   sidebar markup with sample identity text. This replaces that text with the signed-in person and workspace and hides
   the "demo data" disclaimers, which do not apply once the numbers come from the server. */

import { isApiMode } from "../api/client.js";
import { getSession } from "../services/auth-service.js";

const SAMPLE_NAMES = new Set(["Ahd Ammar", "Ahmed Ammar", "Maya Rahman", "Mona Adel", "Karim Said"]);
const SAMPLE_WORKSPACES = new Set(["My Workspace", "Acme Workspace", "My Creative Studio", "Northwind Studio"]);
const initialsOf = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");

export function paintLiveIdentity(root = document) {
    const session = getSession();

    if (!session) {
        return;
    }

    const name = session.name || session.email || "";
    const workspace = session.workspace || "";
    const walker = document.createTreeWalker(root.body ?? root, NodeFilter.SHOW_TEXT);
    const nodes = [];

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        nodes.push(node);
    }

    for (const node of nodes) {
        const text = node.nodeValue.trim();
        const tag = node.parentElement?.tagName;

        if (tag === "SCRIPT" || tag === "STYLE") {
            continue;
        }

        if (/the demo date \([^)]*\)/.test(text)) {
            node.nodeValue = node.nodeValue.replace(/the demo date \([^)]*\)/, "today");
        } else if (SAMPLE_NAMES.has(text)) {
            node.nodeValue = node.nodeValue.replace(text, name);
        } else if (workspace && SAMPLE_WORKSPACES.has(text)) {
            node.nodeValue = node.nodeValue.replace(text, workspace);
        } else if (text === "AA" && /avatar/i.test(node.parentElement?.className ?? "")) {
            node.nodeValue = initialsOf(name);
        }
    }

    root.querySelectorAll?.("[aria-label^='Account:']").forEach((element) => element.setAttribute("aria-label", `Account: ${name}`));
    root.querySelectorAll?.("[class*='demo-note'], .tf-report-demo, #dash-load-demo").forEach((element) => { element.hidden = true; });
    root.querySelectorAll?.("[data-demo-only]").forEach((element) => { element.hidden = true; });
}

if (isApiMode() && typeof document !== "undefined") {
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => paintLiveIdentity());
    } else {
        paintLiveIdentity();
    }

    /* Pages that render later (after top-level awaits) get one more pass. */
    window.addEventListener("load", () => window.setTimeout(() => paintLiveIdentity(), 400));
}
