import { initAppShell } from "../../core/app-shell.js";
import { initWorkspaceSwitcher } from "../../components/workspace-switcher.js";

if (initAppShell()) {
    initWorkspaceSwitcher();
}
