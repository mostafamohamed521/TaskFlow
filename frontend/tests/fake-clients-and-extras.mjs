const TODAY = new Date(); // fixtures are relative to the real current day
/* Fake endpoints for Clients, Deliverables, Client Portal, Milestones, Task Templates,
   Notifications, and Global Search so live browser & adapter tests run offline. */

import { guid, registerSeeder } from "./fake-domain.mjs";

const iso = (daysAgo = 0) => new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth(), TODAY.getUTCDate(), 9, 0) - daysAgo * 86400000).toISOString();
const dateOnly = (offset = 0) => new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth(), TODAY.getUTCDate()) + offset * 86400000).toISOString().slice(0, 10);

registerSeeder((state) => {
    const d = state.domain;
    const ws = d.workspaces[0];
    const p0 = d.projects[0];
    const p1 = d.projects[1];

    const clientId = guid("clnt");
    const delivId = guid("delv");
    const verId = guid("dver");
    const crId = guid("chreq");

    d.clients = [
        {
            id: clientId, workspaceId: ws.id, displayName: "Nour El-Din", companyName: "Nour Interiors",
            contactEmail: "nour@interiors.example", phone: "+201001112233", notes: "Key stakeholder.",
            status: "Active", canManage: true, createdAt: iso(15), updatedAt: iso(1),
            contacts: [{ id: guid("cntc"), fullName: "Nour El-Din", email: "nour@interiors.example", phone: "+201001112233", title: "Creative Director", isPrimary: true }],
            projects: [{ projectId: p0.id, projectName: p0.name, status: "Active", grantedAt: iso(10) }],
            pendingInvitations: [], portalUsers: []
        }
    ];

    d.deliverables = [
        {
            id: delivId, projectId: p0.id, projectName: p0.name, title: "Landing Wireframes", description: "Interactive responsive layouts.",
            status: "InReview", publishedVersionId: verId, canEdit: true, canPublish: true, canReview: false,
            createdByName: state.user.fullName, createdAt: iso(5), updatedAt: iso(1), rowVersion: "DV01",
            versions: [
                { id: verId, versionNumber: 1, originalName: "wireframes-v1.pdf", contentType: "application/pdf", size: 245760, notes: "Initial layout pass.", uploadedByName: state.user.fullName, createdAt: iso(4), publishedAt: iso(3), isCurrentPublished: true }
            ],
            reviews: [],
            changeRequests: [
                { id: crId, deliverableId: delivId, versionId: verId, openedByName: "Nour El-Din", clientName: "Nour Interiors", title: "Tighten hero spacing", description: "Please reduce hero padding on mobile breakpoints.", status: "Open", priority: "High", resolutionNote: null, createdAt: iso(2), resolvedAt: null }
            ],
            comments: [
                { id: guid("dcmm"), deliverableId: delivId, authorId: state.user.id, authorName: state.user.fullName, authorAvatarUrl: null, body: "Ready for stakeholder feedback.", isInternal: false, createdAt: iso(3) }
            ]
        }
    ];

    d.milestones = [
        { id: guid("mile"), projectId: p0.id, title: "Design Sign-Off", description: "Approve landing layout wireframes.", dueDate: dateOnly(7), status: "InProgress", shareWithClient: true, totalTasks: 4, completedTasks: 2, progressPercent: 50, createdAt: iso(12), updatedAt: iso(1), rowVersion: "MS01" },
        { id: guid("mile"), projectId: p0.id, title: "Launch Readiness", description: "Final QA & launch checklist.", dueDate: dateOnly(18), status: "Upcoming", shareWithClient: true, totalTasks: 3, completedTasks: 0, progressPercent: 0, createdAt: iso(10), updatedAt: iso(1), rowVersion: "MS02" }
    ];

    d.templates = [
        { id: guid("ttpl"), workspaceId: ws.id, name: "Sprint QA Checklist", title: "Run pre-release QA pass", description: "Standard QA verification flow.", defaultPriority: "High", estimateMinutes: 90, checklistItems: ["Smoke test critical routes", "Verify responsive breakpoints"], createdAt: iso(20), updatedAt: iso(2) }
    ];

    d.notifications = [
        { id: guid("notf"), type: "TaskAssigned", title: "Task assigned", body: "You were assigned to Finalize homepage design.", isRead: false, readAt: null, linkUrl: "../tasks/index.html", createdAt: iso(0) }
    ];

    d.portalMode = false;
});

const clientSummary = (c) => ({
    id: c.id, workspaceId: c.workspaceId, displayName: c.displayName, companyName: c.companyName,
    contactEmail: c.contactEmail, phone: c.phone, status: c.status, projectCount: c.projects.length, createdAt: c.createdAt, updatedAt: c.updatedAt
});

export function handleClientsAndExtras(ctx) {
    const { method, path, query, body, state, ok, fail, requireAuth, requireFields, cors, res } = ctx;
    const d = state.domain;
    if (!d) return false;
    const route = `${method} ${path}`;
    let m;

    // ---- Clients ----
    if (route === "GET /clients") {
        if (!requireAuth()) return true;
        const items = d.clients.filter((c) => !query.workspaceId || c.workspaceId === query.workspaceId).map(clientSummary);
        ok(res, { items, page: 1, pageSize: 100, totalCount: items.length });
        return true;
    }
    if (route === "POST /clients") {
        if (!requireAuth() || !requireFields(["workspaceId", "displayName"])) return true;
        const created = {
            id: guid("clnt"), workspaceId: body.workspaceId, displayName: body.displayName, companyName: body.companyName || null,
            contactEmail: body.contactEmail || null, phone: body.phone || null, notes: body.notes || null,
            status: "Active", canManage: true, createdAt: iso(0), updatedAt: iso(0),
            contacts: [], projects: [], pendingInvitations: [], portalUsers: []
        };
        d.clients.push(created);
        ok(res, created, 201);
        return true;
    }
    if ((m = /^GET \/clients\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const c = d.clients.find((x) => x.id === m[1]);
        if (!c) { fail(res, 404, "not_found", "Client not found."); return true; }
        ok(res, c);
        return true;
    }
    if ((m = /^PATCH \/clients\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const c = d.clients.find((x) => x.id === m[1]);
        if (!c) { fail(res, 404, "not_found", "Client not found."); return true; }
        Object.assign(c, Object.fromEntries(Object.entries(body || {}).filter(([, v]) => v !== undefined)), { updatedAt: iso(0) });
        ok(res, c);
        return true;
    }
    if ((m = /^POST \/clients\/([^/]+)\/contacts$/.exec(route))) {
        if (!requireAuth()) return true;
        const c = d.clients.find((x) => x.id === m[1]);
        const contact = { id: guid("cntc"), ...body };
        c.contacts.push(contact);
        ok(res, contact, 201);
        return true;
    }
    if ((m = /^PUT \/clients\/([^/]+)\/contacts\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const c = d.clients.find((x) => x.id === m[1]);
        const contact = c.contacts.find((x) => x.id === m[2]);
        if (contact) Object.assign(contact, body);
        ok(res, contact ?? body);
        return true;
    }
    if ((m = /^(POST|DELETE) \/clients\/([^/]+)\/projects\/([^/]+)\/access$/.exec(route))) {
        if (!requireAuth()) return true;
        const c = d.clients.find((x) => x.id === m[2]);
        const p = d.projects.find((x) => x.id === m[3]);
        if (m[1] === "POST" && c && p && !c.projects.some((x) => x.projectId === p.id)) {
            c.projects.push({ projectId: p.id, projectName: p.name, status: "Active", grantedAt: iso(0) });
        } else if (m[1] === "DELETE" && c) {
            c.projects = c.projects.filter((x) => x.projectId !== m[3]);
        }
        ok(res, { ok: true });
        return true;
    }
    if ((m = /^POST \/clients\/([^/]+)\/invitations$/.exec(route))) {
        if (!requireAuth() || !requireFields(["email"])) return true;
        const c = d.clients.find((x) => x.id === m[1]);
        const days = Number(body.expiryDays || 7);
        const inv = { id: guid("cinv"), email: body.email, status: "Pending", createdAt: iso(0), expiresAt: new Date(Date.now() + days * 86400000).toISOString() };
        c.pendingInvitations.push(inv);
        ok(res, inv, 201);
        return true;
    }

    // ---- Deliverables ----
    if ((m = /^GET \/projects\/([^/]+)\/deliverables$/.exec(route))) {
        if (!requireAuth()) return true;
        const list = d.deliverables.filter((x) => x.projectId === m[1]);
        ok(res, list);
        return true;
    }
    if ((m = /^POST \/projects\/([^/]+)\/deliverables$/.exec(route))) {
        if (!requireAuth() || !requireFields(["title"])) return true;
        const p = d.projects.find((x) => x.id === m[1]);
        const created = {
            id: guid("delv"), projectId: m[1], projectName: p?.name || "", title: body.title, description: body.description || null,
            status: "Draft", publishedVersionId: null, canEdit: true, canPublish: true, canReview: false,
            createdByName: state.user.fullName, createdAt: iso(0), updatedAt: iso(0), rowVersion: "DV02",
            versions: [], reviews: [], changeRequests: [], comments: []
        };
        d.deliverables.push(created);
        ok(res, created, 201);
        return true;
    }
    if ((m = /^GET \/deliverables\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const deliv = d.deliverables.find((x) => x.id === m[1]);
        if (!deliv) { fail(res, 404, "not_found", "Deliverable not found."); return true; }
        ok(res, deliv);
        return true;
    }
    if ((m = /^POST \/deliverables\/([^/]+)\/versions$/.exec(route))) {
        if (!requireAuth()) return true;
        const deliv = d.deliverables.find((x) => x.id === m[1]);
        const ver = {
            id: guid("dver"), versionNumber: deliv.versions.length + 1, originalName: "upload.pdf",
            contentType: "application/pdf", size: 4096, notes: "Uploaded from UI.", uploadedByName: state.user.fullName,
            createdAt: iso(0), publishedAt: null, isCurrentPublished: false
        };
        deliv.versions.push(ver);
        ok(res, ver, 201);
        return true;
    }
    if ((m = /^POST \/deliverables\/([^/]+)\/publish$/.exec(route))) {
        if (!requireAuth()) return true;
        const deliv = d.deliverables.find((x) => x.id === m[1]);
        deliv.versions.forEach((v) => { v.isCurrentPublished = v.id === body.versionId; if (v.id === body.versionId) v.publishedAt = iso(0); });
        deliv.publishedVersionId = body.versionId;
        deliv.status = "InReview";
        ok(res, deliv);
        return true;
    }
    if ((m = /^GET \/deliverables\/([^/]+)\/comments$/.exec(route))) {
        if (!requireAuth()) return true;
        const deliv = d.deliverables.find((x) => x.id === m[1]);
        ok(res, deliv ? deliv.comments : []);
        return true;
    }
    if ((m = /^POST \/deliverables\/([^/]+)\/comments$/.exec(route))) {
        if (!requireAuth() || !requireFields(["body"])) return true;
        const deliv = d.deliverables.find((x) => x.id === m[1]);
        const comment = { id: guid("dcmm"), deliverableId: deliv.id, authorId: state.user.id, authorName: state.user.fullName, authorAvatarUrl: null, body: body.body, isInternal: Boolean(body.isInternal), createdAt: iso(0) };
        deliv.comments.push(comment);
        ok(res, comment, 201);
        return true;
    }
    if ((m = /^POST \/deliverables\/([^/]+)\/reviews$/.exec(route))) {
        if (!requireAuth() || !requireFields(["versionId", "decision"])) return true;
        const deliv = d.deliverables.find((x) => x.id === m[1]);
        const v = deliv.versions.find((x) => x.id === body.versionId);
        const review = { id: guid("revw"), deliverableId: deliv.id, versionId: body.versionId, versionNumber: v?.versionNumber || 1, reviewerName: state.user.fullName, clientName: "Nour Interiors", decision: body.decision, comment: body.comment || null, createdAt: iso(0) };
        deliv.reviews.push(review);
        deliv.status = body.decision;
        if (body.decision === "ChangesRequested") {
            deliv.changeRequests.push({ id: guid("chreq"), deliverableId: deliv.id, versionId: body.versionId, openedByName: state.user.fullName, clientName: "Nour Interiors", title: `Changes for ${deliv.title}`, description: body.comment || "Changes requested.", status: "Open", priority: "Medium", resolutionNote: null, createdAt: iso(0), resolvedAt: null });
        }
        ok(res, review, 201);
        return true;
    }
    if ((m = /^POST \/deliverables\/([^/]+)\/change-requests$/.exec(route))) {
        if (!requireAuth() || !requireFields(["description"])) return true;
        const deliv = d.deliverables.find((x) => x.id === m[1]);
        const cr = { id: guid("chreq"), deliverableId: deliv.id, versionId: body.versionId || null, openedByName: state.user.fullName, clientName: "Nour Interiors", title: body.title || "Change Request", description: body.description, status: "Open", priority: body.priority || "Medium", resolutionNote: null, createdAt: iso(0), resolvedAt: null };
        deliv.changeRequests.push(cr);
        ok(res, cr, 201);
        return true;
    }
    if ((m = /^PATCH \/change-requests\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        for (const deliv of d.deliverables) {
            const cr = deliv.changeRequests.find((x) => x.id === m[1]);
            if (cr) {
                if (body.status) cr.status = body.status;
                if (body.resolutionNote !== undefined) cr.resolutionNote = body.resolutionNote;
                if (body.status === "Resolved") cr.resolvedAt = iso(0);
                ok(res, cr);
                return true;
            }
        }
        fail(res, 404, "not_found", "Change request not found.");
        return true;
    }
    if ((m = /^GET \/deliverables\/([^/]+)\/versions\/([^/]+)\/download$/.exec(route))) {
        if (!requireAuth()) return true;
        res.writeHead(200, { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="wireframes-v1.pdf"', ...cors() });
        res.end("%PDF-1.4\n%TaskFlow\n");
        return true;
    }

    // ---- Client Portal ----
    if (route === "GET /client-portal/projects") {
        if (!requireAuth()) return true;
        ok(res, d.projects.filter((p) => !p.isArchived).slice(0, 1).map((p) => ({ projectId: p.id, name: p.name, description: p.description, status: p.status, startDate: p.startDate, dueDate: p.dueDate, clientName: "Nour Interiors", workspaceName: p.workspaceName })));
        return true;
    }
    if ((m = /^GET \/client-portal\/projects\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const p = d.projects.find((x) => x.id === m[1]);
        ok(res, { project: p, deliverables: d.deliverables.filter((x) => x.projectId === m[1] && x.publishedVersionId) });
        return true;
    }
    if ((m = /^GET \/client-portal\/deliverables\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const deliv = d.deliverables.find((x) => x.id === m[1]);
        ok(res, deliv ? { ...deliv, canReview: true, viewer: "Client" } : null);
        return true;
    }
    if ((m = /^GET \/client-portal\/projects\/([^/]+)\/milestones$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(res, d.milestones.filter((ms) => ms.projectId === m[1] && ms.shareWithClient));
        return true;
    }
    if (route === "GET /client-portal/activity") {
        if (!requireAuth()) return true;
        ok(res, { items: [{ id: guid("actv"), actionType: "DeliverablePublished", summary: "Landing Wireframes (V1) was shared.", actorId: state.user.id, actorName: state.user.fullName, projectId: d.projects[0]?.id, projectName: d.projects[0]?.name, createdAt: iso(2) }], page: 1, pageSize: 100, totalCount: 1 });
        return true;
    }

    // ---- Milestones ----
    if ((m = /^GET \/projects\/([^/]+)\/milestones$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(res, d.milestones.filter((ms) => ms.projectId === m[1]));
        return true;
    }
    if ((m = /^POST \/projects\/([^/]+)\/milestones$/.exec(route))) {
        if (!requireAuth() || !requireFields(["title"])) return true;
        const created = { id: guid("mile"), projectId: m[1], title: body.title, description: body.description || null, dueDate: body.dueDate || null, status: body.status || "Upcoming", shareWithClient: body.shareWithClient !== false, totalTasks: 0, completedTasks: 0, progressPercent: 0, createdAt: iso(0), updatedAt: iso(0), rowVersion: "MS09" };
        d.milestones.push(created);
        ok(res, created, 201);
        return true;
    }
    if ((m = /^PATCH \/milestones\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const ms = d.milestones.find((x) => x.id === m[1]);
        if (!ms) { fail(res, 404, "not_found", "Milestone not found."); return true; }
        Object.assign(ms, Object.fromEntries(Object.entries(body || {}).filter(([, v]) => v !== undefined)), { updatedAt: iso(0) });
        ok(res, ms);
        return true;
    }
    if ((m = /^DELETE \/milestones\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        d.milestones = d.milestones.filter((x) => x.id !== m[1]);
        res.writeHead(204, cors());
        res.end();
        return true;
    }

    // ---- Task Templates ----
    if ((m = /^GET \/workspaces\/([^/]+)\/task-templates$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(res, d.templates.filter((t) => t.workspaceId === m[1]));
        return true;
    }
    if ((m = /^POST \/workspaces\/([^/]+)\/task-templates$/.exec(route))) {
        if (!requireAuth() || !requireFields(["name", "title"])) return true;
        const created = { id: guid("ttpl"), workspaceId: m[1], name: body.name, title: body.title, description: body.description || null, defaultPriority: body.defaultPriority || "Medium", estimateMinutes: body.estimateMinutes ?? null, checklistItems: body.checklistItems || [], createdAt: iso(0), updatedAt: iso(0) };
        d.templates.unshift(created);
        ok(res, created, 201);
        return true;
    }
    if ((m = /^PATCH \/task-templates\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const tpl = d.templates.find((x) => x.id === m[1]);
        if (!tpl) { fail(res, 404, "not_found", "Template not found."); return true; }
        Object.assign(tpl, Object.fromEntries(Object.entries(body || {}).filter(([, v]) => v !== undefined)), { updatedAt: iso(0) });
        ok(res, tpl);
        return true;
    }
    if ((m = /^DELETE \/task-templates\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        d.templates = d.templates.filter((x) => x.id !== m[1]);
        res.writeHead(204, cors());
        res.end();
        return true;
    }
    if ((m = /^POST \/projects\/([^/]+)\/tasks\/from-template\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const tpl = d.templates.find((x) => x.id === m[2]);
        ok(res, { id: guid("task"), projectId: m[1], title: tpl?.title || "Templated Task" }, 201);
        return true;
    }

    // ---- Notifications ----
    if (route === "GET /notifications") {
        if (!requireAuth()) return true;
        ok(res, { items: d.notifications, page: 1, pageSize: 20, totalCount: d.notifications.length });
        return true;
    }
    if (route === "GET /notifications/unread-count") {
        if (!requireAuth()) return true;
        ok(res, { unreadCount: d.notifications.filter((n) => !n.isRead).length });
        return true;
    }
    if ((m = /^PATCH \/notifications\/([^/]+)\/read$/.exec(route))) {
        if (!requireAuth()) return true;
        const n = d.notifications.find((x) => x.id === m[1]);
        if (n) { n.isRead = true; n.readAt = iso(0); }
        ok(res, n ?? { id: m[1], isRead: true });
        return true;
    }
    if (route === "POST /notifications/mark-all-read") {
        if (!requireAuth()) return true;
        d.notifications.forEach((n) => { n.isRead = true; n.readAt = iso(0); });
        ok(res, { ok: true });
        return true;
    }

    // ---- Search ----
    if (route === "GET /search") {
        if (!requireAuth()) return true;
        const q = String(query.q || "").toLowerCase();
        const hits = [
            ...d.projects.filter((p) => !p.isArchived && p.name.toLowerCase().includes(q)).map((p) => ({ type: "Project", id: p.id, title: p.name, subtitle: p.description, workspaceId: p.workspaceId, projectId: p.id, url: "/pages/app/projects/index.html" })),
            ...d.clients.filter((c) => c.displayName.toLowerCase().includes(q)).map((c) => ({ type: "Client", id: c.id, title: c.displayName, subtitle: c.companyName, workspaceId: c.workspaceId, projectId: null, url: "/pages/app/clients/index.html" }))
        ];
        ok(res, { query: query.q || "", hits });
        return true;
    }

    return false;
}
