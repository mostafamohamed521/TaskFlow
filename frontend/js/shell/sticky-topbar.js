/* ========================================
   STICKY TOPBAR
   The topbar and the sidebar stay put; only the page content scrolls. The topbar is
   position: sticky (CSS). This marks it `is-stuck` once the page has scrolled, so it gains a
   soft backdrop, and tells CSS how much padding its container has so the backdrop spans the
   full width and reaches the top edge.
======================================== */

function findScroller(topbar) {
    for (let node = topbar.parentElement; node && node !== document.body; node = node.parentElement) {
        const overflowY = getComputedStyle(node).overflowY;

        if (overflowY === "auto" || overflowY === "scroll") {
            return node;
        }
    }

    return window;
}


export function initStickyTopbar() {
    const topbar = document.querySelector(".tf-topbar");

    if (!topbar || topbar.dataset.stickyReady === "true") {
        return;
    }

    topbar.dataset.stickyReady = "true";

    const scroller = findScroller(topbar);
    const getTop = () => (scroller === window ? window.scrollY : scroller.scrollTop);

    let frame = 0;

    function syncPadding() {
        const style = getComputedStyle(topbar.parentElement);

        topbar.style.setProperty("--tf-topbar-pl", style.paddingLeft);
        topbar.style.setProperty("--tf-topbar-pr", style.paddingRight);
        topbar.style.setProperty("--tf-topbar-pt", style.paddingTop);
    }

    function update() {
        frame = 0;
        topbar.classList.toggle("is-stuck", getTop() > 4);
    }

    function onScroll() {
        if (!frame) {
            frame = requestAnimationFrame(update);
        }
    }

    syncPadding();
    update();

    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", syncPadding, { passive: true });
}
