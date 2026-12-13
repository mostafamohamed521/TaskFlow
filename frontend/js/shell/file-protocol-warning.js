if (location.protocol === "file:") {
    document.addEventListener("DOMContentLoaded", () => {
        const bar = document.createElement("div");

        bar.setAttribute("role", "alert");
        bar.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:50;padding:12px 16px;background:#B3201F;color:#fff;font:600 15px Inter,sans-serif;text-align:center";
        bar.textContent = "Open this page through a local server, not by double-clicking it. Run START-HERE.bat (Windows) or start.sh, or use the VS Code Live Server extension.";
        document.body.prepend(bar);
    });
}
