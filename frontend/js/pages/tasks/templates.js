/**
 * TaskFlow — page script (12-task-templates).
 */

import { isApiMode, call } from "../../api/client.js";
import { getActiveWorkspaceId } from "../../core/workspace-context.js";
import { showToast } from "../../modules/toast-manager.js";

(async function () {
    "use strict";

    const apiMode = isApiMode();
    let activeWorkspaceId = null;
    let liveProjects = [];
    const STORAGE_KEY = "taskflow.demo.store.v1";
    const SCHEMA_VERSION = 1;

    const SEED_PROJECTS = [
        { id: "proj-creative-web", name: "Creative Studio Redesign", code: "WEB" },
        { id: "proj-mobile-app", name: "TaskFlow Mobile v2", code: "MOB" },
        { id: "proj-client-launch", name: "Client Portal Rollout", code: "CLT" }
    ];

    const SEED_TEMPLATES = [
        {
            id: "tpl-website-launch",
            name: "Website Launch Checklist",
            description: "Complete checklist to launch a website from development to go-live.",
            category: "Development",
            iconKey: "layout",
            defaultPriority: "High",
            defaultLabels: ["Development", "Release"],
            estimatedMinutes: 120,
            projectScope: "proj-creative-web",
            updatedAt: "2026-11-28T10:00:00.000Z",
            checklist: [
                { id: "chk-1", text: "Verify environment variables and SSL certificate", done: false },
                { id: "chk-2", text: "Run responsive checks across desktop and mobile viewports", done: false },
                { id: "chk-3", text: "Confirm analytics and error telemetry tags", done: false },
                { id: "chk-4", text: "Check meta titles, OpenGraph tags, and sitemap", done: false },
                { id: "chk-5", text: "Validate forms and primary user flows", done: false },
                { id: "chk-6", text: "Confirm backup snapshot and rollback plan", done: false },
                { id: "chk-7", text: "Publish release notes to stakeholders", done: false },
                { id: "chk-8", text: "Monitor post-launch logs for 30 minutes", done: false }
            ]
        },
        {
            id: "tpl-design-review",
            name: "Design Review",
            description: "Standard review process for design assets and deliverables.",
            category: "Design",
            iconKey: "pencil",
            defaultPriority: "Medium",
            defaultLabels: ["Design", "Review"],
            estimatedMinutes: 60,
            projectScope: "proj-creative-web",
            updatedAt: "2026-11-29T14:20:00.000Z",
            checklist: [
                { id: "chk-dr-1", text: "Review design against requirements", done: false },
                { id: "chk-dr-2", text: "Check for brand and style consistency", done: false },
                { id: "chk-dr-3", text: "Collect and address feedback", done: false },
                { id: "chk-dr-4", text: "Approve final design", done: false }
            ]
        },
        {
            id: "tpl-client-handoff",
            name: "Client Handoff",
            description: "Organize deliverables, access, and next steps for a smooth client handoff.",
            category: "Operations",
            iconKey: "handshake",
            defaultPriority: "High",
            defaultLabels: ["Client", "Handoff"],
            estimatedMinutes: 90,
            projectScope: "proj-client-launch",
            updatedAt: "2026-11-27T09:15:00.000Z",
            checklist: [
                { id: "chk-ch-1", text: "Package approved design files and source links", done: false },
                { id: "chk-ch-2", text: "Share repository and staging credentials safely", done: false },
                { id: "chk-ch-3", text: "Walk client through deliverable checklist", done: false },
                { id: "chk-ch-4", text: "Confirm sign-off status in client portal", done: false },
                { id: "chk-ch-5", text: "Document maintenance window and contacts", done: false },
                { id: "chk-ch-6", text: "Archive completed sprint artifacts", done: false }
            ]
        },
        {
            id: "tpl-bug-report",
            name: "Bug Report",
            description: "Template for reporting, tracking, and triaging product bugs.",
            category: "Development",
            iconKey: "bug",
            defaultPriority: "Urgent",
            defaultLabels: ["Bug", "Triage"],
            estimatedMinutes: 45,
            projectScope: "proj-mobile-app",
            updatedAt: "2026-11-30T08:30:00.000Z",
            checklist: [
                { id: "chk-br-1", text: "Capture reproducible steps and viewport details", done: false },
                { id: "chk-br-2", text: "Record expected vs. actual behavior", done: false },
                { id: "chk-br-3", text: "Isolate root cause and regression scope", done: false },
                { id: "chk-br-4", text: "Verify fix and add regression test notes", done: false }
            ]
        },
        {
            id: "tpl-weekly-planning",
            name: "Weekly Planning",
            description: "Plan and organize key tasks and goals for the upcoming week.",
            category: "Productivity",
            iconKey: "calendar",
            defaultPriority: "Medium",
            defaultLabels: ["Planning", "Sprint"],
            estimatedMinutes: 50,
            projectScope: "",
            updatedAt: "2026-11-26T16:00:00.000Z",
            checklist: [
                { id: "chk-wp-1", text: "Review previous week carried-over tasks", done: false },
                { id: "chk-wp-2", text: "Align top three priorities with project milestones", done: false },
                { id: "chk-wp-3", text: "Estimate focus blocks and dependencies", done: false },
                { id: "chk-wp-4", text: "Assign owners and due dates", done: false },
                { id: "chk-wp-5", text: "Publish weekly focus summary", done: false }
            ]
        },
        {
            id: "tpl-content-publishing",
            name: "Content Publishing",
            description: "Create, review, and publish content across selected channels.",
            category: "Marketing",
            iconKey: "megaphone",
            defaultPriority: "Low",
            defaultLabels: ["Content", "Publishing"],
            estimatedMinutes: 75,
            projectScope: "proj-client-launch",
            updatedAt: "2026-11-25T11:45:00.000Z",
            checklist: [
                { id: "chk-cp-1", text: "Draft copy aligned with tone guidelines", done: false },
                { id: "chk-cp-2", text: "Prepare visual assets and alt descriptions", done: false },
                { id: "chk-cp-3", text: "Complete editorial and spelling review", done: false },
                { id: "chk-cp-4", text: "Verify links and UTM parameters", done: false },
                { id: "chk-cp-5", text: "Preview post layout on target channels", done: false },
                { id: "chk-cp-6", text: "Publish live and log URL", done: false },
                { id: "chk-cp-7", text: "Check initial engagement metrics", done: false }
            ]
        }
    ];

    const STARTER_EXAMPLES = [
        {
            id: "starter-sprint-retro",
            name: "Sprint Retrospective (Example)",
            description: "Starter blueprint example to capture wins, blockers, and action items.",
            category: "Productivity",
            iconKey: "calendar",
            defaultPriority: "Medium",
            defaultLabels: ["Retrospective", "Example"],
            estimatedMinutes: 45,
            projectScope: "",
            updatedAt: "2026-11-20T10:00:00.000Z",
            checklist: [
                { id: "st-1", text: "List what went smoothly this cycle", done: false },
                { id: "st-2", text: "Identify bottlenecks or handoff delays", done: false },
                { id: "st-3", text: "Define up to two concrete improvements", done: false }
            ]
        },
        {
            id: "starter-qa-smoke",
            name: "QA Smoke Pass (Example)",
            description: "Starter blueprint example for quick pre-release sanity checks.",
            category: "Development",
            iconKey: "layout",
            defaultPriority: "High",
            defaultLabels: ["QA", "Example"],
            estimatedMinutes: 60,
            projectScope: "proj-creative-web",
            updatedAt: "2026-11-21T10:00:00.000Z",
            checklist: [
                { id: "st-qa-1", text: "Test sign-in, navigation, and primary forms", done: false },
                { id: "st-qa-2", text: "Check console and network responses", done: false }
            ]
        }
    ];

    function cloneData(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    function createDefaultStore() {
        return {
            version: SCHEMA_VERSION,
            canManageTemplates: true,
            templates: cloneData(SEED_TEMPLATES),
            tasks: []
        };
    }

    let store = createDefaultStore();

    function loadStore() {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                return createDefaultStore();
            }
            const parsed = JSON.parse(raw);
            if (!parsed || parsed.version !== SCHEMA_VERSION || !Array.isArray(parsed.templates)) {
                return createDefaultStore();
            }
            return {
                version: SCHEMA_VERSION,
                canManageTemplates: typeof parsed.canManageTemplates === "boolean" ? parsed.canManageTemplates : true,
                templates: parsed.templates,
                tasks: Array.isArray(parsed.tasks) ? parsed.tasks : []
            };
        } catch (_e) {
            return createDefaultStore();
        }
    }

    function saveStore() {
        if (apiMode) return;
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
        } catch (_e) {
            // Ignore storage quota errors in restricted browsers
        }
    }

    const state = {
        selectedTemplateId: "tpl-design-review",
        isDrawerOpen: true,
        openMenuId: null,
        pendingDeleteId: null,
        filters: { search: "", category: "all", project: "all", sort: "updated" }
    };

    const dom = {
        workspace: document.querySelector("[data-templates-workspace]"),
        grid: document.querySelector("[data-templates-grid]"),
        emptySection: document.querySelector("[data-empty-templates]"),
        starterList: document.querySelector("[data-starter-examples-list]"),
        searchInput: document.querySelector("[data-filter-search]"),
        categorySelect: document.querySelector("[data-filter-category]"),
        projectSelect: document.querySelector("[data-filter-project]"),
        sortSelect: document.querySelector("[data-filter-sort]"),
        createBtn: document.querySelector("[data-open-create-template]"),
        permissionToggle: document.querySelector("[data-permission-toggle]"),
        resetDemoBtn: document.querySelector("[data-reset-demo]"),
        statusMessage: document.querySelector("[data-demo-status-text]"),
        createdTasksCount: document.querySelector("[data-created-tasks-count]"),
        drawer: document.querySelector("[data-preview-drawer]"),
        drawerContent: document.querySelector("[data-preview-content]"),
        drawerCloseBtn: document.querySelector("[data-close-drawer]"),
        editorDialog: document.querySelector("[data-editor-dialog]"),
        editorForm: document.querySelector("[data-editor-form]"),
        editorTitle: document.querySelector("[data-editor-title]"),
        checklistRows: document.querySelector("[data-checklist-rows]"),
        addChecklistBtn: document.querySelector("[data-add-checklist-row]"),
        useDialog: document.querySelector("[data-use-dialog]"),
        useForm: document.querySelector("[data-use-form]"),
        deleteDialog: document.querySelector("[data-delete-dialog]"),
        confirmDeleteBtn: document.querySelector("[data-confirm-delete]"),
        deleteTemplateName: document.querySelector("[data-delete-template-name]"),
        mobileMenuBtn: document.querySelector("[data-mobile-menu-btn]"),
        mobileBackdrop: document.querySelector("[data-mobile-backdrop]"),
        sidebar: document.querySelector("[data-app-sidebar]")
    };

    function createSvgIcon(name) {
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "1.9");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.setAttribute("aria-hidden", "true");

        const icons = {
            layout: [
                ["rect", { x: "3", y: "4", width: "18", height: "16", rx: "2" }],
                ["line", { x1: "3", y1: "9", x2: "21", y2: "9" }]
            ],
            pencil: [
                ["path", { d: "M12 20h9" }],
                ["path", { d: "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" }]
            ],
            handshake: [
                ["path", { d: "M11 17l-2 2a2.5 2.5 0 0 1-3.5-3.5l2-2" }],
                ["path", { d: "M13 7l2-2a2.5 2.5 0 1 1 3.5 3.5l-2 2" }],
                ["path", { d: "M8 12l4 4 4-4-4-4-4 4Z" }]
            ],
            bug: [
                ["rect", { x: "8", y: "7", width: "8", height: "11", rx: "4" }],
                ["path", { d: "M12 3v4" }],
                ["path", { d: "M5 10h3" }],
                ["path", { d: "M16 10h3" }],
                ["path", { d: "M5 15h3" }],
                ["path", { d: "M16 15h3" }]
            ],
            calendar: [
                ["rect", { x: "3", y: "4", width: "18", height: "18", rx: "2" }],
                ["line", { x1: "16", y1: "2", x2: "16", y2: "6" }],
                ["line", { x1: "8", y1: "2", x2: "8", y2: "6" }],
                ["line", { x1: "3", y1: "10", x2: "21", y2: "10" }]
            ],
            megaphone: [
                ["path", { d: "M3 11v2a2 2 0 0 0 2 2h2l6 4V5L7 9H5a2 2 0 0 0-2 2Z" }],
                ["path", { d: "M17 9a4 4 0 0 1 0 6" }]
            ],
            checkSquare: [
                ["polyline", { points: "9 11 12 14 22 4" }],
                ["path", { d: "M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" }]
            ],
            flag: [
                ["path", { d: "M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" }],
                ["line", { x1: "4", y1: "22", x2: "4", y2: "15" }]
            ],
            clock: [
                ["circle", { cx: "12", cy: "12", r: "9" }],
                ["polyline", { points: "12 7 12 12 15 15" }]
            ],
            eye: [
                ["path", { d: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" }],
                ["circle", { cx: "12", cy: "12", r: "3" }]
            ]
        };

        (icons[name] || icons.layout).forEach(([tag, attrs]) => {
            const el = document.createElementNS(svgNS, tag);
            Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
            svg.appendChild(el);
        });
        return svg;
    }

    function formatEstimate(minutes) {
        const total = Number(minutes) || 0;
        if (total <= 0) return "";
        if (total < 60) return `${total}m estimate`;
        const hrs = total / 60;
        return `${Number.isInteger(hrs) ? hrs : hrs.toFixed(1)}h estimate`;
    }

    function createPriorityBadge(priority) {
        const p = priority || "Medium";
        const span = document.createElement("span");
        span.className = `priority-badge priority-badge--${p.toLowerCase()}`;
        span.appendChild(createSvgIcon("flag"));
        const txt = document.createElement("span");
        txt.textContent = p;
        span.appendChild(txt);
        return span;
    }

    function getFilteredTemplates() {
        const q = state.filters.search.trim().toLowerCase();
        const list = store.templates.filter((tpl) => {
            const catOk = state.filters.category === "all" || tpl.category === state.filters.category;
            const projOk = state.filters.project === "all" || tpl.projectScope === state.filters.project;
            const qOk =
                !q ||
                tpl.name.toLowerCase().includes(q) ||
                tpl.description.toLowerCase().includes(q) ||
                (tpl.defaultLabels || []).some((l) => l.toLowerCase().includes(q));
            return catOk && projOk && qOk;
        });

        if (state.filters.sort === "name") {
            list.sort((a, b) => a.name.localeCompare(b.name));
        } else if (state.filters.sort === "checklist") {
            list.sort((a, b) => (b.checklist?.length || 0) - (a.checklist?.length || 0));
        } else {
            list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
        }
        return list;
    }

    function renderGrid() {
        const filtered = getFilteredTemplates();
        dom.grid.textContent = "";

        if (store.templates.length === 0) {
            dom.grid.hidden = true;
            dom.emptySection.hidden = false;
            dom.starterList.textContent = "";
            STARTER_EXAMPLES.forEach((ex) => {
                const card = document.createElement("div");
                card.className = "template-card";
                const badge = document.createElement("span");
                badge.className = "starter-badge";
                badge.textContent = "Starter Example (Local)";
                const h3 = document.createElement("h3");
                h3.className = "template-card__title";
                h3.textContent = ex.name;
                const p = document.createElement("p");
                p.className = "template-card__desc";
                p.textContent = ex.description;
                card.appendChild(badge);
                card.appendChild(h3);
                card.appendChild(p);
                dom.starterList.appendChild(card);
            });
            return;
        }

        dom.emptySection.hidden = true;
        dom.grid.hidden = false;

        if (filtered.length === 0) {
            const msg = document.createElement("p");
            msg.className = "preview-block__text";
            msg.textContent = "No templates match the current search or filter criteria.";
            dom.grid.appendChild(msg);
            return;
        }

        filtered.forEach((tpl) => {
            const article = document.createElement("article");
            article.className = "template-card";
            if (tpl.id === state.selectedTemplateId && state.isDrawerOpen) {
                article.classList.add("is-selected");
            }

            const top = document.createElement("div");
            top.className = "template-card__top";

            const titleGroup = document.createElement("div");
            titleGroup.className = "template-card__title-group";
            const iconBox = document.createElement("div");
            iconBox.className = "template-card__icon-box";
            iconBox.appendChild(createSvgIcon(tpl.iconKey));
            const title = document.createElement("h2");
            title.className = "template-card__title";
            title.textContent = tpl.name;
            titleGroup.appendChild(iconBox);
            titleGroup.appendChild(title);

            const menuWrap = document.createElement("div");
            menuWrap.className = "template-card__menu-wrap";
            const moreBtn = document.createElement("button");
            moreBtn.type = "button";
            moreBtn.className = "template-card__more-btn";
            moreBtn.setAttribute("aria-label", `More actions for ${tpl.name}`);
            moreBtn.textContent = "•••";

            const menu = document.createElement("div");
            menu.className = "template-action-menu";
            if (state.openMenuId === tpl.id) {
                menu.classList.add("is-open");
            }

            const editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.disabled = !store.canManageTemplates;
            editBtn.textContent = "Edit Template";
            editBtn.addEventListener("click", () => {
                state.openMenuId = null;
                openEditor(tpl);
            });

            const dupBtn = document.createElement("button");
            dupBtn.type = "button";
            dupBtn.disabled = !store.canManageTemplates;
            dupBtn.textContent = "Duplicate (Local)";
            dupBtn.addEventListener("click", () => {
                state.openMenuId = null;
                const copy = cloneData(tpl);
                copy.id = `tpl-copy-${Date.now()}`;
                copy.name = `${tpl.name} (Copy)`;
                copy.updatedAt = new Date().toISOString();
                store.templates.unshift(copy);
                state.selectedTemplateId = copy.id;
                saveStore();
                renderAll();
            });

            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "is-danger";
            delBtn.disabled = !store.canManageTemplates;
            delBtn.textContent = "Delete Template";
            delBtn.addEventListener("click", () => {
                state.openMenuId = null;
                state.pendingDeleteId = tpl.id;
                dom.deleteTemplateName.textContent = tpl.name;
                dom.deleteDialog.showModal();
            });

            menu.appendChild(editBtn);
            menu.appendChild(dupBtn);
            menu.appendChild(delBtn);

            moreBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                state.openMenuId = state.openMenuId === tpl.id ? null : tpl.id;
                renderGrid();
            });

            menuWrap.appendChild(moreBtn);
            menuWrap.appendChild(menu);
            top.appendChild(titleGroup);
            top.appendChild(menuWrap);

            const desc = document.createElement("p");
            desc.className = "template-card__desc";
            desc.textContent = tpl.description;

            const metaRow = document.createElement("div");
            metaRow.className = "template-card__meta-row";
            const cat = document.createElement("span");
            cat.className = "category-pill";
            cat.textContent = tpl.category;
            metaRow.appendChild(cat);

            const statsRow = document.createElement("div");
            statsRow.className = "template-card__stats-row";
            const chk = document.createElement("span");
            chk.className = "template-stat-item";
            chk.appendChild(createSvgIcon("checkSquare"));
            const chkTxt = document.createElement("span");
            chkTxt.textContent = `${tpl.checklist.length} checklist items`;
            chk.appendChild(chkTxt);
            statsRow.appendChild(chk);
            statsRow.appendChild(createPriorityBadge(tpl.defaultPriority));

            const est = formatEstimate(tpl.estimatedMinutes);
            if (est) {
                const estEl = document.createElement("span");
                estEl.className = "template-stat-item";
                estEl.appendChild(createSvgIcon("clock"));
                const estTxt = document.createElement("span");
                estTxt.textContent = est;
                estEl.appendChild(estTxt);
                statsRow.appendChild(estEl);
            }

            const actions = document.createElement("div");
            actions.className = "template-card__actions";

            const previewBtn = document.createElement("button");
            previewBtn.type = "button";
            previewBtn.className = "btn btn-secondary btn-sm";
            previewBtn.appendChild(createSvgIcon("eye"));
            const prevTxt = document.createElement("span");
            prevTxt.textContent = "Preview";
            previewBtn.appendChild(prevTxt);
            previewBtn.addEventListener("click", () => {
                state.selectedTemplateId = tpl.id;
                state.isDrawerOpen = true;
                renderAll();
            });

            const useBtn = document.createElement("button");
            useBtn.type = "button";
            useBtn.className = "btn btn-primary btn-sm";
            useBtn.textContent = "Use Template";
            useBtn.addEventListener("click", () => openUseModal(tpl));

            actions.appendChild(previewBtn);
            actions.appendChild(useBtn);

            article.appendChild(top);
            article.appendChild(desc);
            article.appendChild(metaRow);
            article.appendChild(statsRow);
            article.appendChild(actions);
            dom.grid.appendChild(article);
        });
    }

    function renderDrawer() {
        dom.workspace.classList.toggle("is-drawer-closed", !state.isDrawerOpen);
        dom.drawer.hidden = !state.isDrawerOpen;
        dom.drawerContent.textContent = "";

        if (!state.isDrawerOpen) return;

        const tpl =
            store.templates.find((t) => t.id === state.selectedTemplateId) ||
            getFilteredTemplates()[0] ||
            store.templates[0];

        if (!tpl) {
            const empty = document.createElement("p");
            empty.className = "preview-block__text";
            empty.textContent = "Select a template to inspect its blueprint.";
            dom.drawerContent.appendChild(empty);
            return;
        }

        state.selectedTemplateId = tpl.id;

        const head = document.createElement("div");
        head.className = "preview-blueprint-head";
        const iconBox = document.createElement("div");
        iconBox.className = "template-card__icon-box";
        iconBox.appendChild(createSvgIcon(tpl.iconKey));
        const wrap = document.createElement("div");
        const h2 = document.createElement("h2");
        h2.className = "preview-blueprint-title";
        h2.textContent = tpl.name;
        const sub = document.createElement("p");
        sub.className = "preview-blueprint-sub";
        const proj = SEED_PROJECTS.find((p) => p.id === tpl.projectScope);
        sub.textContent = proj ? `Template · ${proj.name}` : "Template · All Projects";
        wrap.appendChild(h2);
        wrap.appendChild(sub);
        head.appendChild(iconBox);
        head.appendChild(wrap);
        dom.drawerContent.appendChild(head);

        const descBlock = document.createElement("div");
        descBlock.className = "preview-block";
        const descLbl = document.createElement("span");
        descLbl.className = "preview-block__label";
        descLbl.textContent = "Description";
        const descTxt = document.createElement("p");
        descTxt.className = "preview-block__text";
        descTxt.textContent = tpl.description;
        descBlock.appendChild(descLbl);
        descBlock.appendChild(descTxt);
        dom.drawerContent.appendChild(descBlock);

        const prioRow = document.createElement("div");
        prioRow.className = "preview-inline-row";
        const prioLbl = document.createElement("span");
        prioLbl.className = "preview-block__label";
        prioLbl.textContent = "Default Priority";
        prioRow.appendChild(prioLbl);
        prioRow.appendChild(createPriorityBadge(tpl.defaultPriority));
        dom.drawerContent.appendChild(prioRow);

        const labelsBlock = document.createElement("div");
        labelsBlock.className = "preview-block";
        const labelsLbl = document.createElement("span");
        labelsLbl.className = "preview-block__label";
        labelsLbl.textContent = "Labels";
        const labelsList = document.createElement("div");
        labelsList.className = "preview-labels-list";
        (tpl.defaultLabels || []).forEach((lbl) => {
            const chip = document.createElement("span");
            chip.className = "preview-tag-chip";
            chip.textContent = `${lbl} ×`;
            labelsList.appendChild(chip);
        });
        labelsBlock.appendChild(labelsLbl);
        labelsBlock.appendChild(labelsList);
        dom.drawerContent.appendChild(labelsBlock);

        const chkBlock = document.createElement("div");
        chkBlock.className = "preview-block";
        const chkLbl = document.createElement("span");
        chkLbl.className = "preview-block__label";
        chkLbl.textContent = `Checklist (${tpl.checklist.length} items)`;
        const ul = document.createElement("ul");
        ul.className = "preview-checklist";
        tpl.checklist.forEach((item) => {
            const li = document.createElement("li");
            li.className = "preview-checklist-item";
            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.checked = Boolean(item.done);
            cb.setAttribute("aria-label", item.title || item.text || item.label || "Checklist item");
            cb.addEventListener("change", () => {
                item.done = cb.checked;
                saveStore();
            });
            const span = document.createElement("span");
            span.textContent = item.text;
            li.appendChild(cb);
            li.appendChild(span);
            ul.appendChild(li);
        });
        chkBlock.appendChild(chkLbl);
        chkBlock.appendChild(ul);
        dom.drawerContent.appendChild(chkBlock);

        const cta = document.createElement("button");
        cta.type = "button";
        cta.className = "btn btn-primary";
        cta.textContent = "✓ Use This Template";
        cta.addEventListener("click", () => openUseModal(tpl));
        dom.drawerContent.appendChild(cta);
    }

    function renderStatus() {
        dom.createdTasksCount.textContent = apiMode
            ? `${store.tasks.length} tasks created from templates in this session`
            : `${store.tasks.length} demo tasks created locally`;
        dom.createBtn.disabled = !store.canManageTemplates;
        dom.permissionToggle.checked = store.canManageTemplates;
        dom.statusMessage.textContent = store.canManageTemplates
            ? "Local demo storage active (schema v1). No backend persistence."
            : "Read-only demo role active: create, edit, and delete actions are disabled.";
    }

    function renderAll() {
        renderStatus();
        renderGrid();
        renderDrawer();
    }

    function addChecklistRow(value) {
        const row = document.createElement("div");
        row.className = "checklist-builder-row";
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "form-control";
        inp.placeholder = "Checklist step...";
        inp.value = value || "";
        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "btn btn-secondary btn-sm";
        rm.textContent = "Remove";
        rm.addEventListener("click", () => row.remove());
        row.appendChild(inp);
        row.appendChild(rm);
        dom.checklistRows.appendChild(row);
    }

    function openEditor(tpl) {
        if (!store.canManageTemplates) return;
        dom.editorForm.reset();
        dom.editorForm.querySelectorAll("[data-field-error]").forEach((e) => (e.textContent = ""));
        dom.editorForm.querySelectorAll("[aria-invalid]").forEach((e) => e.removeAttribute("aria-invalid"));
        dom.checklistRows.textContent = "";

        const isEdit = Boolean(tpl);
        dom.editorTitle.textContent = isEdit ? "Edit Task Template" : "Create Task Template";
        dom.editorForm.elements.id.value = isEdit ? tpl.id : "";
        dom.editorForm.elements.name.value = isEdit ? tpl.name : "";
        dom.editorForm.elements.description.value = isEdit ? tpl.description : "";
        dom.editorForm.elements.category.value = isEdit ? tpl.category : "Development";
        dom.editorForm.elements.defaultPriority.value = isEdit ? tpl.defaultPriority : "Medium";
        dom.editorForm.elements.defaultLabels.value = isEdit ? (tpl.defaultLabels || []).join(", ") : "";
        dom.editorForm.elements.estimatedMinutes.value = isEdit ? tpl.estimatedMinutes : 60;
        dom.editorForm.elements.projectScope.value = isEdit ? tpl.projectScope || "" : "";

        (isEdit ? tpl.checklist.map((c) => c.text) : [""]).forEach((txt) => addChecklistRow(txt));
        dom.editorDialog.showModal();
        dom.editorForm.elements.name.focus();
    }

    function openUseModal(tpl) {
        dom.useForm.reset();
        dom.useForm.querySelectorAll("[data-field-error]").forEach((e) => (e.textContent = ""));
        dom.useForm.querySelectorAll("[aria-invalid]").forEach((e) => e.removeAttribute("aria-invalid"));

        dom.useForm.elements.templateId.value = tpl.id;
        dom.useForm.elements.title.value = tpl.name;
        dom.useForm.elements.projectId.value = tpl.projectScope || SEED_PROJECTS[0].id;
        dom.useForm.elements.priority.value = tpl.defaultPriority;

        const list = dom.useForm.querySelector("[data-use-checklist-preview]");
        list.textContent = "";
        tpl.checklist.forEach((c) => {
            const li = document.createElement("li");
            li.className = "preview-checklist-item";
            li.textContent = `• ${c.text}`;
            list.appendChild(li);
        });

        dom.useDialog.showModal();
    }

    function mapApiTemplate(t) {
        return {
            id: t.id,
            name: t.name,
            title: t.title,
            description: t.description ?? "",
            category: "Development",
            iconKey: "layout",
            defaultPriority: t.defaultPriority || "Medium",
            defaultLabels: [],
            estimatedMinutes: t.estimateMinutes ?? 0,
            projectScope: "",
            updatedAt: t.updatedAt || t.createdAt || new Date().toISOString(),
            checklist: (t.checklistItems ?? []).map((text, idx) => ({ id: `chk-${idx}`, text, done: false }))
        };
    }

    async function loadLiveState() {
        activeWorkspaceId = getActiveWorkspaceId();
        if (!activeWorkspaceId) {
            const ws = await call((api) => api.workspaces.list({ page: 1, pageSize: 10 })).catch(() => ({ items: [] }));
            activeWorkspaceId = ws?.items?.[0]?.id ?? null;
        }
        if (!activeWorkspaceId) {
            liveProjects = [];
            store = { version: SCHEMA_VERSION, canManageTemplates: true, templates: [], tasks: [] };
            return;
        }
        const [projRes, tplList] = await Promise.all([
            call((api) => api.projects.list(activeWorkspaceId, { page: 1, pageSize: 100, archived: false })),
            call((api) => api.tasks.templates(activeWorkspaceId))
        ]);
        liveProjects = (projRes?.items ?? []).map((p) => ({ id: p.id, name: p.name }));
        store = {
            version: SCHEMA_VERSION,
            canManageTemplates: true,
            templates: (tplList ?? []).map(mapApiTemplate),
            tasks: store.tasks || []
        };
    }

    async function init() {
        if (apiMode) {
            await loadLiveState();
            if (dom.resetDemoBtn) dom.resetDemoBtn.hidden = true;
            if (dom.permissionToggle?.closest("label")) dom.permissionToggle.closest("label").hidden = true;
        } else {
            store = loadStore();
        }

        const projectOptions = apiMode ? liveProjects : SEED_PROJECTS;
        projectOptions.forEach((p) => {
            [dom.projectSelect, dom.editorForm.elements.projectScope, dom.useForm.elements.projectId].forEach((sel) => {
                const opt = document.createElement("option");
                opt.value = p.id;
                opt.textContent = p.name;
                sel.appendChild(opt);
            });
        });

        dom.createBtn.addEventListener("click", () => openEditor(null));
        dom.addChecklistBtn.addEventListener("click", () => addChecklistRow(""));

        dom.drawerCloseBtn.addEventListener("click", () => {
            state.isDrawerOpen = false;
            renderAll();
        });

        dom.searchInput.addEventListener("input", (e) => {
            state.filters.search = e.target.value;
            renderGrid();
        });

        dom.categorySelect.addEventListener("change", (e) => {
            state.filters.category = e.target.value;
            renderGrid();
        });

        dom.projectSelect.addEventListener("change", (e) => {
            state.filters.project = e.target.value;
            renderGrid();
        });

        dom.sortSelect.addEventListener("change", (e) => {
            state.filters.sort = e.target.value;
            renderGrid();
        });

        dom.editorForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(dom.editorForm);
            const name = String(fd.get("name") || "").trim();
            const steps = Array.from(dom.checklistRows.querySelectorAll("input"))
                .map((i, idx) => ({ id: `chk-${Date.now()}-${idx}`, text: i.value.trim(), done: false }))
                .filter((s) => s.text.length > 0);

            if (!name) {
                dom.editorForm.elements.name.setAttribute("aria-invalid", "true");
                dom.editorForm.querySelector('[data-error-for="name"]').textContent = "Template name is required.";
                dom.editorForm.elements.name.focus();
                return;
            }
            if (steps.length === 0) {
                dom.editorForm.querySelector('[data-error-for="checklist"]').textContent = "Add at least one checklist step.";
                return;
            }

            const id = String(fd.get("id") || "").trim();
            if (apiMode) {
                if (!activeWorkspaceId) {
                    showToast("Select or create a workspace first.", { type: "error" });
                    return;
                }
                const estRaw = Number(fd.get("estimatedMinutes") || 0);
                const payload = {
                    name,
                    title: name,
                    description: String(fd.get("description") || "").trim() || null,
                    defaultPriority: String(fd.get("defaultPriority") || "Medium"),
                    estimateMinutes: estRaw > 0 ? estRaw : null,
                    ...(id && !(estRaw > 0) ? { clearEstimate: true } : {}),
                    checklistItems: steps.map((s) => s.text)
                };
                try {
                    const saved = id
                        ? await call((api) => api.tasks.updateTemplate(id, payload))
                        : await call((api) => api.tasks.createTemplate(activeWorkspaceId, payload));
                    await loadLiveState();
                    state.selectedTemplateId = saved?.id || store.templates[0]?.id || null;
                    state.isDrawerOpen = true;
                    dom.editorDialog.close();
                    renderAll();
                } catch (error) {
                    showToast(error?.message || "Could not save task template.", { type: "error" });
                }
                return;
            }

            const record = {
                id: id || `tpl-${Date.now()}`,
                name: name,
                description: String(fd.get("description") || "").trim(),
                category: String(fd.get("category") || "Development"),
                iconKey: "layout",
                defaultPriority: String(fd.get("defaultPriority") || "Medium"),
                defaultLabels: String(fd.get("defaultLabels") || "")
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                estimatedMinutes: Number(fd.get("estimatedMinutes") || 0),
                projectScope: String(fd.get("projectScope") || ""),
                checklist: steps,
                updatedAt: new Date().toISOString()
            };

            const idx = store.templates.findIndex((t) => t.id === record.id);
            if (idx >= 0) {
                record.iconKey = store.templates[idx].iconKey;
                store.templates[idx] = record;
            } else {
                store.templates.unshift(record);
            }

            state.selectedTemplateId = record.id;
            state.isDrawerOpen = true;
            saveStore();
            dom.editorDialog.close();
            renderAll();
        });

        dom.useForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(dom.useForm);
            const projectId = String(fd.get("projectId") || "");
            const title = String(fd.get("title") || "").trim();

            if (!projectId) {
                dom.useForm.elements.projectId.setAttribute("aria-invalid", "true");
                dom.useForm.querySelector('[data-error-for="projectId"]').textContent = "Select a project first.";
                return;
            }
            if (!title) {
                dom.useForm.elements.title.setAttribute("aria-invalid", "true");
                dom.useForm.querySelector('[data-error-for="title"]').textContent = "Task title is required.";
                return;
            }

            if (apiMode) {
                const templateId = String(fd.get("templateId") || state.selectedTemplateId || "");
                try {
                    const created = await call((api) => api.tasks.createFromTemplate(projectId, templateId, {
                        dueDate: String(fd.get("dueDate") || "") || null
                    }));
                    store.tasks.unshift({
                        id: created?.id || `task-${Date.now()}`,
                        projectId,
                        title: created?.title || title,
                        priority: String(fd.get("priority") || "Medium"),
                        dueDate: String(fd.get("dueDate") || ""),
                        createdAt: new Date().toISOString()
                    });
                    dom.useDialog.close();
                    renderStatus();
                } catch (error) {
                    showToast(error?.message || "Could not create task from template.", { type: "error" });
                }
                return;
            }

            store.tasks.unshift({
                id: `task-${Date.now()}`,
                projectId: projectId,
                title: title,
                priority: String(fd.get("priority") || "Medium"),
                dueDate: String(fd.get("dueDate") || ""),
                createdAt: new Date().toISOString()
            });
            saveStore();
            dom.useDialog.close();
            renderStatus();
        });

        dom.confirmDeleteBtn.addEventListener("click", async () => {
            if (state.pendingDeleteId) {
                if (apiMode) {
                    try {
                        await call((api) => api.tasks.deleteTemplate(state.pendingDeleteId));
                        state.pendingDeleteId = null;
                        await loadLiveState();
                        if (!store.templates.some((t) => t.id === state.selectedTemplateId)) {
                            state.selectedTemplateId = store.templates[0]?.id || null;
                        }
                        renderAll();
                    } catch (error) {
                        showToast(error?.message || "Could not delete template.", { type: "error" });
                    }
                    dom.deleteDialog.close();
                    return;
                }
                store.templates = store.templates.filter((t) => t.id !== state.pendingDeleteId);
                if (state.selectedTemplateId === state.pendingDeleteId) {
                    state.selectedTemplateId = store.templates[0]?.id || null;
                }
                state.pendingDeleteId = null;
                saveStore();
                renderAll();
            }
            dom.deleteDialog.close();
        });

        document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
            btn.addEventListener("click", () => btn.closest("dialog").close());
        });

        dom.permissionToggle.addEventListener("change", (e) => {
            store.canManageTemplates = e.target.checked;
            saveStore();
            renderAll();
        });

        dom.resetDemoBtn.addEventListener("click", () => {
            store = createDefaultStore();
            state.selectedTemplateId = "tpl-design-review";
            state.isDrawerOpen = true;
            saveStore();
            renderAll();
        });

        document.querySelector("[data-load-starters]").addEventListener("click", () => {
            const clones = cloneData(STARTER_EXAMPLES).map((ex, i) => ({
                ...ex,
                id: `tpl-st-${Date.now()}-${i}`,
                updatedAt: new Date().toISOString()
            }));
            store.templates.push(...clones);
            state.selectedTemplateId = clones[0].id;
            saveStore();
            renderAll();
        });

        document.addEventListener("click", () => {
            if (state.openMenuId) {
                state.openMenuId = null;
                renderGrid();
            }
        });

        dom.mobileMenuBtn?.addEventListener("click", () => {
            const open = dom.sidebar?.classList.toggle("is-open");
            dom.mobileBackdrop?.classList.toggle("is-open", open);
            dom.mobileMenuBtn?.setAttribute("aria-expanded", String(open));
        });

        dom.mobileBackdrop?.addEventListener("click", () => {
            dom.sidebar?.classList.remove("is-open");
            dom.mobileBackdrop?.classList.remove("is-open");
            dom.mobileMenuBtn?.setAttribute("aria-expanded", "false");
        });

        renderAll();
    }

    init();
})();
