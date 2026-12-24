/* ========================================
   WORKSPACE MODULES (sample data)
   One script drives the Projects, Tasks, Calendar,
   Time Tracking, Team and Reports pages. The page is
   chosen with <body data-module="...">. Changes are
   kept in localStorage for this browser only.
======================================== */

import { isApiMode, call } from "../../api/client.js";
import { getActiveWorkspaceId } from "../../core/workspace-context.js";
import { initAppShell } from "../../core/app-shell.js";
import { initWorkspaceSwitcher } from "../../components/workspace-switcher.js";
import { showToast } from "../../modules/toast-manager.js";
import { confirmDialog } from "../../modules/modal-manager.js";
import { DEMO_TODAY } from "../../services/mock/mock-dashboard-service.js";
import { addDays, dueText, loadWorkspace, saveWorkspace, toKey } from "../../services/mock/mock-workspace-data-service.js";


const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = MONTHS.map((month) => month.slice(0, 3));
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STATUS_LABELS = { done: "Done", progress: "In Progress", todo: "To Do" };
const FOLDER_ICON = "M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z";

const page = document.body.dataset.module;
const list = document.querySelector("#module-list");
const empty = document.querySelector("#module-empty");

let workspace = null;
let account = null;


/* ----------------------------------------
   State
---------------------------------------- */

function save() {
    saveWorkspace(account, workspace);
}


/* ----------------------------------------
   Shared helpers
---------------------------------------- */

function el(tag, className, text) {
    const node = document.createElement(tag);

    if (className) {
        node.className = className;
    }

    if (text !== undefined) {
        node.textContent = text;
    }

    return node;
}


function folderIcon(project) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");

    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", FOLDER_ICON);
    svg.append(path);

    const wrap = el("span", "tf-project__icon");

    wrap.style.color = project.color;
    wrap.style.backgroundColor = project.tint;
    wrap.append(svg);

    return wrap;
}


function bindAddForm(onSubmit) {
    const addButton = document.querySelector("#module-add");
    const form = document.querySelector("#module-form");

    if (!addButton || !form) {
        return;
    }

    const input = form.querySelector("input");

    addButton.addEventListener("click", () => {
        form.hidden = !form.hidden;

        if (!form.hidden) {
            input.focus();
        }
    });

    document.querySelector("#module-cancel").addEventListener("click", () => {
        form.reset();
        form.hidden = true;
    });

    form.addEventListener("submit", (event) => {
        event.preventDefault();

        const value = input.value.trim();

        if (!value) {
            return;
        }

        onSubmit(value, form.querySelector("select")?.value || "Member");
        form.reset();
        form.hidden = true;
    });
}


/* ----------------------------------------
   Projects
---------------------------------------- */

function renderProjects() {
    const query = (document.querySelector("#module-filter")?.value || "").trim().toLowerCase();
    const visible = workspace.projects.filter((project) => project.name.toLowerCase().includes(query));

    list.replaceChildren(
        ...visible.map((project) => {
            const item = el("li", "tf-module-card");
            const head = el("div", "tf-module-card__head");
            const bar = el("span", "tf-bar");
            const fill = el("span", "tf-bar__fill");

            fill.style.width = `${project.percent}%`;
            fill.style.backgroundColor = project.color;
            bar.append(fill);

            head.append(folderIcon(project), el("h2", "tf-module-card__title", project.name));
            item.append(
                head,
                bar,
                el("p", "tf-module-card__meta", `${project.percent}% complete`)
            );

            return item;
        })
    );

    empty.hidden = visible.length > 0;
}


function initProjects() {
    const palette = [
        { color: "#0B7A2E", tint: "#DCEFD8" },
        { color: "#7C4DDB", tint: "#EEE7FB" },
        { color: "#F29A1F", tint: "#FDEBD3" },
        { color: "#1F5FD1", tint: "#DFE8FA" }
    ];

    document.querySelector("#module-filter").addEventListener("input", renderProjects);
    bindAddForm((name) => {
        workspace.projects.unshift({ id: `p${Date.now()}`, name, percent: 0, ...palette[workspace.projects.length % palette.length] });
        save();
        renderProjects();
        showToast("Project added.", { type: "success" });
    });
    renderProjects();
}


/* ----------------------------------------
   Tasks
---------------------------------------- */

const requestedFilter = new URLSearchParams(window.location.search).get("filter");
let taskFilter = ["todo", "progress", "done"].includes(requestedFilter) ? requestedFilter : "all";


function renderTasks() {
    const visible = workspace.tasks.filter((task) => taskFilter === "all" || task.status === taskFilter);

    list.replaceChildren(
        ...visible.map((task) => {
            const item = el("li", `tf-task${task.status === "done" ? " tf-task--done" : ""}`);
            const checkbox = el("input", "tf-checkbox__input tf-task__check");
            const title = el("label", "tf-task__title", task.title);
            const status = el("span", `tf-task__status tf-task__status--${task.status}`, STATUS_LABELS[task.status]);
            const due = el("span", "tf-task__due", dueText(task.due));

            checkbox.type = "checkbox";
            checkbox.id = `module-${task.id}`;
            checkbox.checked = task.status === "done";
            title.htmlFor = checkbox.id;
            checkbox.addEventListener("change", () => {
                task.status = checkbox.checked ? "done" : "todo";
                save();
                renderTasks();
            });

            item.append(checkbox, title, status, due);

            return item;
        })
    );

    empty.hidden = visible.length > 0;
}


function initTasks() {
    document.querySelectorAll("#module-chips .tf-chip").forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.filter === taskFilter));
    });

    document.querySelector("#module-chips").addEventListener("click", (event) => {
        const chip = event.target.closest("[data-filter]");

        if (!chip) {
            return;
        }

        taskFilter = chip.dataset.filter;
        document.querySelectorAll("#module-chips .tf-chip").forEach((button) => {
            button.setAttribute("aria-pressed", String(button === chip));
        });
        renderTasks();
    });

    bindAddForm((title) => {
        workspace.tasks.unshift({ id: `t${Date.now()}`, title, status: "todo", due: toKey(addDays(1)) });
        save();
        renderTasks();
        showToast("Task added.", { type: "success" });
    });

    renderTasks();
}


/* ----------------------------------------
   Calendar
---------------------------------------- */

let viewYear = DEMO_TODAY.getFullYear();
let viewMonth = DEMO_TODAY.getMonth();


function renderCalendar() {
    const first = new Date(viewYear, viewMonth, 1);
    const days = new Date(viewYear, viewMonth + 1, 0).getDate();
    const todayKey = toKey(DEMO_TODAY);
    const cells = WEEKDAYS.map((day) => el("div", "tf-calendar__weekday", day));

    document.querySelector("#calendar-title").textContent = `${MONTHS[viewMonth]} ${viewYear}`;

    for (let blank = 0; blank < first.getDay(); blank += 1) {
        cells.push(el("div", "tf-calendar__cell tf-calendar__cell--blank"));
    }

    for (let day = 1; day <= days; day += 1) {
        const key = toKey(new Date(viewYear, viewMonth, day));
        const cell = el("div", `tf-calendar__cell${key === todayKey ? " tf-calendar__cell--today" : ""}`);

        cell.append(el("span", "tf-calendar__day", String(day)));

        workspace.tasks
            .filter((task) => task.due === key)
            .slice(0, 2)
            .forEach((task) => cell.append(el("span", `tf-calendar__task tf-calendar__task--${task.status}`, task.title)));

        cells.push(cell);
    }

    list.replaceChildren(...cells);
}


function initCalendar() {
    const move = (step) => {
        viewMonth += step;

        if (viewMonth < 0) {
            viewMonth = 11;
            viewYear -= 1;
        } else if (viewMonth > 11) {
            viewMonth = 0;
            viewYear += 1;
        }

        renderCalendar();
    };

    document.querySelector("#calendar-prev").addEventListener("click", () => move(-1));
    document.querySelector("#calendar-next").addEventListener("click", () => move(1));
    document.querySelector("#calendar-today").addEventListener("click", () => {
        viewYear = DEMO_TODAY.getFullYear();
        viewMonth = DEMO_TODAY.getMonth();
        renderCalendar();
    });
    renderCalendar();
}


/* ----------------------------------------
   Time tracking
---------------------------------------- */

let timerStart = null;
let timerHandle = null;


function formatDuration(seconds) {
    const hours = String(Math.floor(seconds / 3600)).padStart(2, "0");
    const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
    const secs = String(seconds % 60).padStart(2, "0");

    return `${hours}:${minutes}:${secs}`;
}


function renderEntries() {
    list.replaceChildren(
        ...workspace.entries.map((entry) => {
            const item = el("li", "tf-entry");

            item.append(
                el("span", "tf-entry__project", entry.project),
                el("span", "tf-entry__date", entry.date),
                el("span", "tf-entry__time", formatDuration(entry.seconds))
            );

            return item;
        })
    );

    empty.hidden = workspace.entries.length > 0;
}


function initTimeTracking() {
    const clock = document.querySelector("#timer-clock");
    const toggle = document.querySelector("#timer-toggle");
    const select = document.querySelector("#timer-project");

    select.replaceChildren(
        ...workspace.projects.map((project) => {
            const option = el("option", "", project.name);

            option.value = project.name;

            return option;
        })
    );

    toggle.addEventListener("click", () => {
        const label = toggle.querySelector(".tf-button__label");

        if (timerStart === null) {
            timerStart = Date.now();
            label.textContent = "Stop Timer";
            select.disabled = true;
            timerHandle = window.setInterval(() => {
                clock.textContent = formatDuration(Math.floor((Date.now() - timerStart) / 1000));
            }, 500);

            return;
        }

        const seconds = Math.max(1, Math.floor((Date.now() - timerStart) / 1000));

        window.clearInterval(timerHandle);
        timerStart = null;
        label.textContent = "Start Timer";
        select.disabled = false;
        clock.textContent = "00:00:00";
        workspace.entries.unshift({
            project: select.value,
            seconds,
            date: `${MONTHS_SHORT[DEMO_TODAY.getMonth()]} ${DEMO_TODAY.getDate()}`
        });
        save();
        renderEntries();
        showToast("Time entry saved.", { type: "success" });
    });

    document.querySelector("#timer-clear").addEventListener("click", () => {
        workspace.entries = [];
        save();
        renderEntries();
    });

    renderEntries();
}


/* ----------------------------------------
   Team
---------------------------------------- */

let activeWorkspaceId = null;

async function loadLiveTeam() {
    const wsId = activeWorkspaceId;
    if (!wsId) {
        workspace = { members: [], projects: [], tasks: [] };
        return;
    }

    const [membersPage, invitationsPage] = await Promise.all([
        call((api) => api.workspaces.members(wsId, { page: 1, pageSize: 100 })),
        call((api) => api.workspaces.invitations(wsId, { page: 1, pageSize: 100 })).catch(() => ({ items: [] }))
    ]);

    const members = (membersPage?.items ?? []).map((m) => ({
        userId: m.userId ?? m.id,
        name: m.fullName || m.email || "Member",
        email: m.email || "",
        role: m.role || "Member",
        isInvitation: false
    }));
    const pendingInvites = (invitationsPage?.items ?? [])
        .filter((inv) => inv.status === "Pending")
        .map((inv) => ({
            invitationId: inv.id,
            name: inv.email.split("@")[0],
            email: inv.email,
            role: `Invited · ${inv.role}`,
            isInvitation: true
        }));

    workspace = { ...(workspace || {}), members: [...members, ...pendingInvites] };
}

function renderTeam() {
    document.querySelector("#module-count").textContent = `${workspace.members.length} members`;

    list.replaceChildren(
        ...workspace.members.map((member) => {
            const item = el("li", "tf-module-card tf-member");
            const initials = (member.name || "M").split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();

            item.append(
                el("span", "tf-member__avatar", initials),
                el("h2", "tf-module-card__title", member.name),
                el("p", "tf-module-card__meta", member.email),
                el("span", "tf-member__role", member.role)
            );

            if (isApiMode() && activeWorkspaceId) {
                const actions = el("div", "tf-member__actions");
                if (!member.isInvitation && member.userId && member.role !== "Owner") {
                    const roleSelect = el("select", "tf-select");
                    roleSelect.setAttribute("aria-label", `Change role for ${member.name}`);
                    ["Admin", "Member", "Viewer"].forEach((r) => {
                        const opt = document.createElement("option");
                        opt.value = r;
                        opt.textContent = r;
                        opt.selected = member.role === r;
                        roleSelect.append(opt);
                    });
                    roleSelect.addEventListener("change", async () => {
                        try {
                            await call((api) => api.workspaces.changeMemberRole(activeWorkspaceId, member.userId, roleSelect.value));
                            showToast(`Updated ${member.name} to ${roleSelect.value}.`, { type: "success" });
                            await loadLiveTeam();
                            renderTeam();
                        } catch (error) {
                            roleSelect.value = member.role;
                            showToast(error?.message || "Could not update role.", { type: "error" });
                        }
                    });
                    const removeBtn = el("button", "tf-btn tf-btn--ghost", "Remove");
                    removeBtn.type = "button";
                    removeBtn.addEventListener("click", async () => {
                        if (!(await confirmDialog({ title: "Remove team member?", body: `${member.name} will lose access to this workspace right away.`, confirmText: "Remove", danger: true }))) return;
                        try {
                            await call((api) => api.workspaces.removeMember(activeWorkspaceId, member.userId));
                            showToast(`${member.name} removed.`, { type: "success" });
                            await loadLiveTeam();
                            renderTeam();
                        } catch (error) {
                            showToast(error?.message || "Could not remove member.", { type: "error" });
                        }
                    });
                    actions.append(roleSelect, removeBtn);
                } else if (member.isInvitation && member.invitationId) {
                    const revokeBtn = el("button", "tf-btn tf-btn--ghost", "Revoke");
                    revokeBtn.type = "button";
                    revokeBtn.addEventListener("click", async () => {
                        try {
                            await call((api) => api.workspaces.revokeInvitation(activeWorkspaceId, member.invitationId));
                            showToast(`Revoked invitation for ${member.email}.`, { type: "success" });
                            await loadLiveTeam();
                            renderTeam();
                        } catch (error) {
                            showToast(error?.message || "Could not revoke invitation.", { type: "error" });
                        }
                    });
                    actions.append(revokeBtn);
                }
                if (actions.childNodes.length) item.append(actions);
            }

            return item;
        })
    );
}


function initTeam() {
    bindAddForm(async (email, role = "Member") => {
        if (workspace.members.some((member) => member.email.toLowerCase() === email.toLowerCase())) {
            showToast("That person is already on the team.", { type: "error" });

            return;
        }

        if (isApiMode() && activeWorkspaceId) {
            try {
                await call((api) => api.workspaces.invite(activeWorkspaceId, { email, role: ["Admin", "Member", "Viewer"].includes(role) ? role : "Member" }));
                await loadLiveTeam();
                renderTeam();
                showToast(`Invitation sent to ${email}.`, { type: "success" });
            } catch (error) {
                showToast(error?.message || "Could not send invitation.", { type: "error" });
            }
            return;
        }

        const name = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

        workspace.members.push({ name, email, role: "Invited" });
        save();
        renderTeam();
        showToast(`Invitation sent to ${email}.`, { type: "success" });
    });

    renderTeam();
}


/* ----------------------------------------
   Reports
---------------------------------------- */

function initReports() {
    const done = workspace.tasks.filter((task) => task.status === "done").length;
    const progress = workspace.tasks.filter((task) => task.status === "progress").length;
    const figures = [
        ["Projects", workspace.projects.length],
        ["Tasks", workspace.tasks.length],
        ["In Progress", progress],
        ["Completed", done]
    ];

    document.querySelector("#module-stats").replaceChildren(
        ...figures.map(([label, value]) => {
            const item = el("li", "tf-stat tf-stat--green");
            const body = el("div", "tf-stat__body");

            body.append(el("p", "tf-stat__value", String(value)), el("p", "tf-stat__label", label));
            item.append(body);

            return item;
        })
    );

    list.replaceChildren(
        ...workspace.projects.map((project) => {
            const item = el("li", "tf-project");
            const bar = el("span", "tf-bar");
            const fill = el("span", "tf-bar__fill");

            fill.style.width = `${project.percent}%`;
            fill.style.backgroundColor = project.color;
            bar.append(fill);
            item.append(folderIcon(project), el("span", "tf-project__name", project.name), bar, el("span", "tf-project__percent", `${project.percent}%`));

            return item;
        })
    );

    document.querySelector("#report-export").addEventListener("click", () => {
        const rows = [["Project", "Percent complete"], ...workspace.projects.map((project) => [project.name, project.percent])];
        const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
        const link = document.createElement("a");

        link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        link.download = "taskflow-projects.csv";
        link.click();
        URL.revokeObjectURL(link.href);
        showToast("Report exported.", { type: "success" });
    });
}


/* ----------------------------------------
   Start
---------------------------------------- */

const INITIALIZERS = {
    projects: initProjects,
    tasks: initTasks,
    calendar: initCalendar,
    "time-tracking": initTimeTracking,
    team: initTeam,
    reports: initReports
};


async function start() {
    const context = initAppShell();

    initWorkspaceSwitcher();

    if (!context) {
        return;
    }

    account = { email: context.session?.email || "demo", name: context.session?.name || "You", role: context.session?.role === "owner" ? "Owner" : "Member" };
    if (isApiMode() && page === "team") {
        activeWorkspaceId = getActiveWorkspaceId() || context.session?.workspaceId || null;
        if (!activeWorkspaceId) {
            const wsList = await call((api) => api.workspaces.list({ page: 1, pageSize: 10 })).catch(() => ({ items: [] }));
            activeWorkspaceId = wsList?.items?.[0]?.id ?? null;
        }
        await loadLiveTeam();
    } else {
        workspace = await loadWorkspace(account);
    }
    INITIALIZERS[page]();
}


start();
