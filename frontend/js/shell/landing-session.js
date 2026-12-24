/*
 * Keeps a signed-in person signed in on the public side of the site.
 *  - landing / public pages: "Log In" and "Get Started" become "Go to Overview"
 *  - login / register pages: a signed-in person is sent straight to their home
 * The real session is the HttpOnly cookie; the server is asked once per page (API mode).
 * Visiting the landing page never signs anyone out; only "Sign out" does.
 */
import { getHomeRouteFor, restoreSession } from "../services/auth-service.js";

const ROOT = new URL("../../", import.meta.url);

async function currentSession() {
    try {
        return await restoreSession();
    } catch {
        return null; /* API unreachable: behave as signed out, change nothing */
    }
}

function homeUrlFor(session) {
    return new URL(getHomeRouteFor(session), new URL("pages/auth/", ROOT)).href;
}

function relabel(link, text) {
    const node = [...link.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.nodeValue.trim());

    if (node) {
        node.nodeValue = node.nodeValue.replace(node.nodeValue.trim(), text);
    } else if (!link.querySelector("svg")) {
        link.textContent = text;
    }
}

const session = await currentSession();

if (session) {
    const home = homeUrlFor(session);
    const path = window.location.pathname;

    const isClient = session.workspaceType === "client";

    if (/\/pages\/client-portal\/login\.html$/.test(path)) {
        /* Only a signed-in client skips this page; anyone else may still sign in as a client. */
        if (isClient) window.location.replace(home);
    } else if (/\/pages\/auth\/(login|register)\.html$/.test(path)) {
        window.location.replace(home);
    } else {
        if (isClient) {
            document.querySelectorAll('a[href$="client-portal/login.html"]').forEach((link) => {
                link.setAttribute("href", home);
                relabel(link, "Open Client Portal");
            });
        }
        document.querySelectorAll('a[href$="auth/login.html"], a[href$="auth/register.html"]').forEach((link) => {
            link.setAttribute("href", home);
            relabel(link, "Go to Overview");
        });
        document.documentElement.dataset.signedIn = "true";
    }
}
