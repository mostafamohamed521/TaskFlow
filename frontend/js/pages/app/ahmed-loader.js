/* ========================================
   LOADER FOR THE WORKSPACE / PROJECT PAGES
   These pages are classic scripts that share one DB object. In API mode the
   server data has to exist before they run, so this module loads it first and
   then adds the page's scripts in their original order.

   <script type="module" src=".../ahmed-loader.js" data-scripts="a.js,b.js"></script>
   (script paths are relative to the page, like normal src attributes)
======================================== */

import { isApiMode } from "../../api/client.js";

const loaderTag = document.querySelector("script[data-scripts]");
const scripts = (loaderTag?.dataset.scripts ?? "").split(",").map((item) => item.trim()).filter(Boolean);

function addScript(src) {
    return new Promise((resolve, reject) => {
        const element = document.createElement("script");

        element.src = new URL(src, document.baseURI).href;
        element.async = false;
        element.addEventListener("load", resolve, { once: true });
        element.addEventListener("error", () => reject(new Error(`Could not load ${src}`)), { once: true });
        document.body.append(element);
    });
}

function showFailure(error) {
    const root = document.getElementById("page-root");
    const box = document.createElement("div");

    box.className = "info";
    box.setAttribute("role", "alert");
    box.textContent = `Could not load this page from the server. ${error?.message ?? ""}`.trim();
    (root ?? document.body).prepend(box);
}

try {
    if (isApiMode()) {
        const { loadBundle, live } = await import("../../services/api/api-ahmed-data.js");

        window.__TF_BUNDLE = await loadBundle();
        window.TF_LIVE = live;
    }

    for (const src of scripts) {
        await addScript(src);
    }
} catch (error) {
    showFailure(error);
}
