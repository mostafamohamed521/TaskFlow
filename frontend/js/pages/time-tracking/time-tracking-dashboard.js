import '../../modules/time-tracking/time-tracking-dashboard.js';

/* CSP forbids inline handlers: close the manual-entry dialog from here. */
document.addEventListener("click", (event) => {
    const cancel = event.target.closest?.("#manual-cancel-btn");
    if (cancel) {
        cancel.closest("dialog")?.close();
    }
});
