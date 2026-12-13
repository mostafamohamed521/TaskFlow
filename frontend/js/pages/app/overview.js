/* ========================================
   OVERVIEW DASHBOARD
   Renders sample dashboard data: stats, progress
   donut, project status, recent tasks and the
   productivity line chart (plain SVG, no library).
======================================== */

import { initAppShell } from "../../core/app-shell.js";
import { initWorkspaceSwitcher } from "../../components/workspace-switcher.js";
import { DEMO_TODAY, getDashboardData, getRangeDates } from "../../services/mock/mock-dashboard-service.js";
import { BASELINE_TASKS, dueText as demoDueText, loadWorkspace, saveWorkspace } from "../../services/mock/mock-workspace-data-service.js";
import { isApiMode, toUserError } from "../../api/client.js";

/* API mode: every number on this page comes from /reports/* and /dashboard/overview (services/api/dashboard-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/dashboard-live.js") : null;
const dueText = (key) => (liveApi ? liveApi.dueLabel(key) : demoDueText(key));


const SVG_NS = "http://www.w3.org/2000/svg";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const VISIBLE_PROJECTS = 4;
const VISIBLE_TASKS = 5;

const STATUS_LABELS = {
    done: "Done",
    progress: "In Progress",
    todo: "To Do"
};

/* Accent colors of the approved Overview design, by row position. */
const PROJECT_ACCENTS = [
    { color: "#0B6B1E", tint: "#EAF7E4" },
    { color: "#7A3CF0", tint: "#F4EDFC" },
    { color: "#FF9412", tint: "#FDF0E3" },
    { color: "#085CDC", tint: "#E7F1FA" }
];

const PROGRESS_COLORS = {
    completed: "#06862A",
    inProgress: "#82CF8C",
    notStarted: "#CDC9C6"
};

const DONUT_RADIUS = 52.6;

const FOLDER_ICON = "M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z";

const controls = {
    range: document.querySelector("#dashboard-range"),
    rangeLabel: document.querySelector("#dashboard-range-label"),
    progressPeriod: document.querySelector("#progress-period"),
    productivityPeriod: document.querySelector("#productivity-period")
};

let data = null;
let workspace = null;
let account = null;


/* ----------------------------------------
   Small helpers
---------------------------------------- */

function shortDate(date) {
    return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}


function svgElement(name, attributes = {}) {
    const element = document.createElementNS(SVG_NS, name);

    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));

    return element;
}


function iconSvg(pathData, className) {
    const svg = svgElement("svg", {
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.8",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "aria-hidden": "true",
        class: className
    });

    svg.append(svgElement("path", { d: pathData }));

    return svg;
}


/* ----------------------------------------
   Renderers
---------------------------------------- */

function renderRangeLabel() {
    const { start, end } = liveApi ? liveApi.rangeDates(controls.range.value) : getRangeDates(controls.range.value);

    controls.rangeLabel.textContent = `${shortDate(start)} – ${shortDate(end)}, ${end.getFullYear()}`;
}


function renderStats(stats) {
    Object.entries(stats).forEach(([key, stat]) => {
        const valueElement = document.querySelector(`[data-stat="${key}"]`);
        const deltaElement = document.querySelector(`[data-delta="${key}"]`);
        const isDown = stat.delta < 0;

        valueElement.textContent = String(stat.value);

        if (stat.delta === null || stat.delta === undefined) {
            deltaElement.hidden = true;

            return;
        }

        deltaElement.textContent = `${isDown ? "↓" : "↑"} ${stat.delta > 0 ? "+" : ""}${stat.delta}%`;
        deltaElement.classList.toggle("tf-stat__delta--down", isDown);
        deltaElement.setAttribute("aria-label", `${isDown ? "Down" : "Up"} ${Math.abs(stat.delta)} percent`);
    });
}


function renderProgress(progress) {
    const total = progress.completed + progress.inProgress + progress.notStarted;
    const percent = progress.percent ?? (total ? Math.round((progress.completed / total) * 100) : 0);
    const circumference = 2 * Math.PI * DONUT_RADIUS;
    const ring = document.querySelector("#donut-ring");

    const progressRing = document.querySelector("#donut-ring-progress");
    const progressShare = total ? progress.inProgress / total : 0;
    const completedLength = (percent / 100) * circumference;

    ring.setAttribute("stroke-dasharray", `${completedLength} ${circumference}`);
    /* The In Progress arc continues where the Completed arc stops. */
    progressRing.setAttribute("stroke-dasharray", `${progressShare * circumference} ${circumference}`);
    progressRing.setAttribute("stroke-dashoffset", String(-completedLength));
    document.querySelector("#donut-value").textContent = `${percent}%`;

    const rows = [
        { label: "Completed", value: progress.completed, share: progress.shares?.[0], color: PROGRESS_COLORS.completed },
        { label: "In Progress", value: progress.inProgress, share: progress.shares?.[1], color: PROGRESS_COLORS.inProgress },
        { label: "To Do / In Review", value: progress.notStarted, share: progress.shares?.[2], color: PROGRESS_COLORS.notStarted }
    ];

    document.querySelector("#progress-legend").replaceChildren(
        ...rows.map((row) => {
            const item = document.createElement("li");
            const swatch = document.createElement("span");
            const label = document.createElement("span");
            const value = document.createElement("span");
            const count = document.createElement("strong");
            const share = document.createElement("span");

            item.className = "tf-legend__item";
            swatch.className = "tf-legend__swatch";
            swatch.style.backgroundColor = row.color;
            label.textContent = row.label;
            value.className = "tf-legend__value";
            count.className = "tf-legend__count";
            count.textContent = String(row.value);
            share.className = "tf-legend__share";
            share.textContent = `(${row.share ?? (total ? Math.round((row.value / total) * 100) : 0)}%)`;
            value.append(count, share);

            item.append(swatch, label, value);

            return item;
        }),
        createTotalRow(total)
    );
}


function createTotalRow(total) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    const value = document.createElement("strong");

    item.className = "tf-legend__total";
    label.textContent = "Total Tasks";
    value.textContent = String(total);
    item.append(label, value);

    return item;
}


function renderProjects(projects) {
    const visible = projects.slice(0, VISIBLE_PROJECTS);

    document.querySelector("#project-list").replaceChildren(
        ...visible.map((project, index) => {
            const accent = PROJECT_ACCENTS[index] || { color: project.color, tint: project.tint };
            const item = document.createElement("li");
            const icon = document.createElement("span");
            const name = document.createElement("a");
            const bar = document.createElement("span");
            const fill = document.createElement("span");
            const percent = document.createElement("span");

            item.className = "tf-project";

            icon.className = "tf-project__icon";
            icon.style.color = accent.color;
            icon.style.backgroundColor = accent.tint;
            icon.append(iconSvg(FOLDER_ICON));

            name.className = "tf-project__name";
            name.href = project.id ? `../projects/overview.html?project=${encodeURIComponent(project.id)}` : "../projects/index.html";
            name.textContent = project.name;

            bar.className = "tf-bar";
            bar.setAttribute("role", "progressbar");
            bar.setAttribute("aria-label", `${project.name} progress`);
            bar.setAttribute("aria-valuenow", String(project.percent));
            bar.setAttribute("aria-valuemin", "0");
            bar.setAttribute("aria-valuemax", "100");

            fill.className = "tf-bar__fill";
            fill.style.width = `${project.percent}%`;
            fill.style.backgroundColor = accent.color;
            bar.append(fill);

            percent.className = "tf-project__percent";
            percent.textContent = `${project.percent}%`;

            item.append(icon, name, bar, percent);

            return item;
        })
    );
}


function renderTasks(tasks) {
    const visible = tasks.slice(0, VISIBLE_TASKS);

    document.querySelector("#task-list").replaceChildren(
        ...visible.map((task) => {
            const item = document.createElement("li");
            const checkbox = document.createElement("input");
            const title = document.createElement("label");
            const status = document.createElement("span");
            const due = document.createElement("span");
            const id = `task-${tasks.indexOf(task)}`;

            item.className = `tf-task${task.status === "done" ? " tf-task--done" : ""}`;

            checkbox.type = "checkbox";
            checkbox.id = id;
            checkbox.className = "tf-checkbox__input tf-task__check";
            checkbox.checked = task.status === "done";
            checkbox.addEventListener("change", () => toggleTask(task, checkbox.checked));

            title.className = "tf-task__title";
            title.htmlFor = id;
            title.textContent = task.title;

            status.className = `tf-task__status tf-task__status--${task.status}`;
            status.textContent = STATUS_LABELS[task.status];

            due.className = "tf-task__due";
            due.textContent = dueText(task.due);

            item.append(checkbox, title, status, due);

            return item;
        })
    );
}


function toggleTask(task, isDone) {
    if (liveApi) {
        liveApi.completeTask(task.id, isDone).then(() => loadDashboard(), (error) => { showError(toUserError(error)); loadDashboard(); });

        return;
    }

    task.status = isDone ? "done" : "todo";
    saveWorkspace(account, workspace);
    renderAll();
}


/* Line chart in a 704 x 224 viewBox (1 unit = 1px at the 1920px design). */
function renderProductivity(points) {
    const chart = document.querySelector("#productivity-chart");
    const box = { gridLeft: 37, gridRight: 688, left: 47, right: 664, top: 13, bottom: 189 };
    const maxValue = liveApi ? Math.max(5, Math.ceil(Math.max(...points.map((point) => point.value)) / 5) * 5) : 20;
    const step = (box.right - box.left) / Math.max(points.length - 1, 1);

    const x = (index) => box.left + index * step;
    const y = (value) => box.bottom - (value / maxValue) * (box.bottom - box.top);

    const defs = svgElement("defs");
    const gradient = svgElement("linearGradient", { id: "productivity-gradient", x1: "0", y1: "0", x2: "0", y2: "1" });

    gradient.append(
        svgElement("stop", { offset: "0", "stop-color": "#6BCB75", "stop-opacity": "0.72" }),
        svgElement("stop", { offset: "1", "stop-color": "#BFE8B8", "stop-opacity": "0.12" })
    );
    defs.append(gradient);

    const children = [defs];

    [0, 1, 2, 3, 4, 5].map((step) => (step * maxValue) / 5).forEach((tick) => {
        children.push(svgElement("line", { class: "tf-line-chart__grid", x1: box.gridLeft, x2: box.gridRight, y1: y(tick), y2: y(tick) }));

        const label = svgElement("text", { class: "tf-line-chart__axis-label", x: box.gridLeft - 9, y: y(tick) + 6, "text-anchor": "end" });

        label.textContent = String(tick);
        children.push(label);
    });

    const labelEvery = points.length > 7 ? 2 : 1;

    points.forEach((point, index) => {
        if (index % labelEvery !== 0 && index !== points.length - 1) {
            return;
        }

        const label = svgElement("text", { class: "tf-line-chart__axis-label", x: x(index), y: box.bottom + 26, "text-anchor": "middle" });

        label.textContent = shortDate(point.date);
        children.push(label);
    });

    const linePath = points.map((point, index) => `${index ? "L" : "M"}${x(index)} ${y(point.value)}`).join(" ");
    const areaPath = `${linePath} L${x(points.length - 1)} ${box.bottom} L${box.left} ${box.bottom} Z`;

    children.push(svgElement("path", { class: "tf-line-chart__area", d: areaPath }));
    children.push(svgElement("path", { class: "tf-line-chart__line", d: linePath }));

    points.forEach((point, index) => {
        const dot = svgElement("circle", { class: "tf-line-chart__point", cx: x(index), cy: y(point.value), r: 6.5 });
        const tooltip = svgElement("title");

        tooltip.textContent = `${shortDate(point.date)}: ${point.value} tasks completed`;
        dot.append(tooltip);
        children.push(dot);
    });

    chart.replaceChildren(...children);

    document.querySelector("#productivity-summary").textContent =
        `Tasks completed per day, from ${points[0].value} on ${shortDate(points[0].date)} `
        + `to ${points[points.length - 1].value} on ${shortDate(points[points.length - 1].date)}.`;
}


/* ----------------------------------------
   Data loading + controls
---------------------------------------- */

function workspaceCounts() {
    const count = (status) => workspace.tasks.filter((task) => task.status === status).length;

    return {
        total: workspace.tasks.length - BASELINE_TASKS.total,
        done: count("done") - BASELINE_TASKS.done,
        progress: count("progress") - BASELINE_TASKS.progress,
        todo: count("todo") - BASELINE_TASKS.todo
    };
}


/* The sample numbers move with the real task list. */
function adjustedStats(stats) {
    const change = workspaceCounts();

    return {
        total: { ...stats.total, value: stats.total.value + change.total },
        inProgress: { ...stats.inProgress, value: stats.inProgress.value + change.progress },
        completed: { ...stats.completed, value: stats.completed.value + change.done },
        overdue: stats.overdue
    };
}


function adjustedProgress(progress) {
    const change = workspaceCounts();
    const completed = progress.completed + change.done;
    const inProgress = progress.inProgress + change.progress;
    const notStarted = progress.notStarted + change.todo;
    const total = completed + inProgress + notStarted;
    const shift = (base, delta) => Math.max(0, Math.min(100, base + Math.round((delta * 100) / total)));

    return {
        completed,
        inProgress,
        notStarted,
        percent: shift(progress.percent, change.done),
        shares: [
            shift(progress.shares[0], change.done),
            shift(progress.shares[1], change.progress),
            shift(progress.shares[2], change.todo)
        ]
    };
}


function renderAll() {
    renderRangeLabel();
    renderStats(adjustedStats(data.stats));
    renderProgress(adjustedProgress(data.progress));
    renderProjects(workspace.projects);
    renderTasks(workspace.tasks);
    renderProductivity(data.productivity);
}


function showError(message) {
    const box = document.createElement("div");

    box.setAttribute("role", "alert");
    box.style.cssText = "margin:16px 0;padding:14px 18px;border:1px solid #e5d5d5;border-radius:12px;background:#fff7f7;color:#7a2e2e";
    box.textContent = message;
    document.querySelector("#dashboard-error")?.remove();
    box.id = "dashboard-error";
    (document.querySelector("main") || document.body).prepend(box);
}


async function loadDashboard() {
    if (liveApi) {
        try {
            data = await liveApi.loadDashboard({ range: controls.range.value, progressPeriod: controls.progressPeriod.value, days: Number(controls.productivityPeriod.value) });
            document.querySelector("#dashboard-error")?.remove();
            renderStats(data.stats);
            renderProgress(data.progress);
            renderProjects(data.projects);
            renderTasks(data.tasks);
            renderProductivity(data.productivity);
        } catch (error) {
            showError(toUserError(error));
        }

        return;
    }

    data = await getDashboardData({
        range: controls.range.value,
        progressPeriod: controls.progressPeriod.value,
        days: Number(controls.productivityPeriod.value)
    });

    renderAll();
}


function initializeOverview() {
    const context = initAppShell();

    if (!context) {
        return;
    }

    initWorkspaceSwitcher();

    account = { email: context.session?.email || "demo", name: context.session?.name || "You", role: context.session?.role === "owner" ? "Owner" : "Member" };

    [controls.range, controls.progressPeriod, controls.productivityPeriod].forEach((select) => {
        select.addEventListener("change", loadDashboard);
    });

    renderRangeLabel();

    if (liveApi) {
        loadDashboard();

        return;
    }

    loadWorkspace(account).then((loaded) => {
        workspace = loaded;
        loadDashboard();
    });
}


initializeOverview();
