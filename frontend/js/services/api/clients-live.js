/* Clients, Client Portal and Deliverables (API mode).

   js/pages/clients/workflow.js renders all 27 pages (16 staff + 11 portal) from one in-memory model:
     data = { clients, deliverables, requests, activity }   and   projects[]
   with index based references (client.projects = indices into `projects`, deliverable.project = index).
   This module builds that model from the API and writes changes back. */

import { call } from "../../api/client.js";
import { getSession } from "../auth-service.js";

export const projects = [];
export const data = { clients: [], deliverables: [], requests: [], activity: [] };
export const milestones = new Map();
export const meta = { portal: false, workspaceId: null, loaded: false };

const fileOwners = new Map();
const blobUrls = new Map();

const DAY = 86400000;
const fmt = (iso, utc = false) => {
    if (!iso) return "";
    const date = new Date(iso);

    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", ...(utc ? { timeZone: "UTC" } : {}) });
};
const fmtDateOnly = (value) => (value ? fmt(`${value}T00:00:00Z`, true) : "");
const sizeLabel = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

async function allPages(fetchPage) {
    const items = [];

    for (let page = 1; page <= 20; page += 1) {
        const result = await fetchPage({ page, pageSize: 100 });

        items.push(...result.items);

        if (items.length >= result.totalCount || result.items.length === 0) break;
    }

    return items;
}

/* ---------- status vocabulary ---------- */

const DELIVERABLE_STATUS_UI = { InReview: "Awaiting Review", Approved: "Approved", ChangesRequested: "Changes Requested" };
const REQUEST_STATUS_UI = { Open: "Open", InProgress: "In Progress", Resolved: "Resolved", Rejected: "Closed" };
const REQUEST_STATUS_API = Object.fromEntries(Object.entries(REQUEST_STATUS_UI).map(([api, ui]) => [ui, api]));
const DECISION_UI = { Approved: "Approved", ChangesRequested: "Changes Requested" };

/* ---------- mappers ---------- */

const projectIndex = (id) => projects.findIndex((p) => p.id === id);

const toStaffProject = (dto) => ({
    id: dto.id, name: dto.name, description: dto.description ?? "", progress: dto.progressPercent ?? 0,
    start: fmtDateOnly(dto.startDate), due: fmtDateOnly(dto.dueDate), lead: "", status: dto.status, clientName: ""
});

const toPortalProject = (dto) => ({
    id: dto.projectId, name: dto.name, description: dto.description ?? "", progress: 0,
    start: fmtDateOnly(dto.startDate), due: fmtDateOnly(dto.dueDate), lead: "", status: dto.status, clientName: dto.clientName, workspaceName: dto.workspaceName
});

function versionStatus(detail, version, reviews) {
    if (!version.publishedAt) return "Draft";

    const latest = reviews.filter((r) => r.versionId === version.id).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];

    if (version.isCurrentPublished) {
        return DELIVERABLE_STATUS_UI[detail.status] ?? (latest ? DECISION_UI[latest.decision] : "Awaiting Review");
    }

    return latest ? DECISION_UI[latest.decision] : "Superseded";
}

export function toDeliverable(detail, projectIdx, plainComments = []) {
    const reviews = detail.reviews ?? [];
    const versions = [...(detail.versions ?? [])].sort((a, b) => b.versionNumber - a.versionNumber).map((v) => {
        fileOwners.set(v.id, detail.id);

        return {
            id: v.id, number: v.versionNumber, date: fmt(v.publishedAt ?? v.createdAt), status: versionStatus(detail, v, reviews),
            notes: v.notes ?? "", by: v.uploadedByName ?? "", published: Boolean(v.publishedAt),
            files: [{ id: v.id, name: v.originalName, size: sizeLabel(v.size) }]
        };
    });
    const combinedComments = [
        ...reviews.filter((r) => r.comment).map((r) => ({
            at: r.createdAt,
            name: r.clientName ? `${r.reviewerName} (${r.clientName})` : r.reviewerName,
            date: fmt(r.createdAt),
            text: r.comment
        })),
        ...plainComments.map((c) => ({
            at: c.createdAt,
            name: c.authorName || "Member",
            date: fmt(c.createdAt),
            text: c.body
        }))
    ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).map(({ name, date, text }) => ({ name, date, text }));

    return {
        id: detail.id, name: detail.title, description: detail.description ?? "", project: projectIdx, versions, comments: combinedComments,
        status: detail.status, canEdit: Boolean(detail.canEdit), canPublish: Boolean(detail.canPublish), canReview: Boolean(detail.canReview), apiReviews: reviews
    };
}

const splitDescription = (description) => {
    const text = String(description ?? "");
    const parts = text.split(/\n\n/);

    if (parts.length > 1) return { title: parts[0].slice(0, 120), text: parts.slice(1).join("\n\n") };

    return { title: text.length > 80 ? `${text.slice(0, 77)}…` : text, text };
};

function toRequests(detail, d) {
    return (detail.changeRequests ?? []).map((cr) => {
        const hasTitle = Boolean(cr.title && String(cr.title).trim());
        const split = splitDescription(cr.description);
        const title = hasTitle ? String(cr.title).trim() : split.title;
        const text = hasTitle ? String(cr.description ?? "") : split.text;
        const version = d.versions.find((v) => v.id === cr.versionId) ?? d.versions.find((v) => v.published) ?? d.versions[0];
        const updates = cr.resolutionNote || cr.resolvedAt
            ? [{ title: REQUEST_STATUS_UI[cr.status] ?? cr.status, text: cr.resolutionNote || "The project team updated the request status.", date: fmt(cr.resolvedAt ?? cr.createdAt) }]
            : [];

        return {
            id: cr.id, no: 0, title, text, deliverable: d.id, version: version?.number ?? 1, priority: cr.priority ?? "Medium",
            status: REQUEST_STATUS_UI[cr.status] ?? cr.status, date: fmt(cr.createdAt), updates, openedBy: cr.openedByName, created: cr.createdAt
        };
    });
}

function toClient(detail) {
    const primary = (detail.contacts ?? []).find((c) => c.isPrimary) ?? detail.contacts?.[0];
    const pending = (detail.pendingInvitations ?? []).filter((i) => i.status === "Pending");
    const portalUsers = detail.portalUsers ?? [];
    const accessIdx = (detail.projects ?? []).filter((p) => p.status === "Active").map((p) => projectIndex(p.projectId)).filter((i) => i >= 0);
    const invitation = pending[0] ? {
        id: pending[0].id, expiry: Math.max(1, Math.ceil((Date.parse(pending[0].expiresAt) - Date.now()) / DAY)), projects: accessIdx, date: fmt(pending[0].createdAt)
    } : null;

    return {
        id: detail.id, name: detail.displayName, company: detail.companyName ?? "", email: detail.contactEmail ?? "", phone: detail.phone ?? "",
        status: detail.status === "Archived" ? "Archived" : (pending.length && !portalUsers.length ? "Invited" : "Active"),
        created: fmt(detail.createdAt), activity: fmt(detail.updatedAt), projects: accessIdx, type: "Client",
        contact: primary?.fullName ?? detail.displayName, role: primary?.title ?? "", notes: detail.notes ?? "",
        contactId: primary?.id ?? null, invitation, portalUsers: portalUsers.length, canManage: Boolean(detail.canManage)
    };
}

/* ---------- derived: change request numbering and the activity feed ---------- */

function rebuildDerived() {
    data.requests.sort((a, b) => Date.parse(a.created) - Date.parse(b.created));
    data.requests.forEach((r, i) => { r.no = i + 1; });
    data.requests.reverse();

    const events = [];

    for (const d of data.deliverables) {
        for (const v of d.versions) {
            if (v.published) events.push({ at: v.rawDate ?? v.date, label: ["New Version Shared", `${d.name} (V${v.number}) was shared for review.`, d.project, "versions", d.id] });
        }

        for (const r of d.apiReviews) {
            events.push({
                at: r.createdAt,
                label: [r.decision === "Approved" ? "Review Completed" : "Change Request Created", `${r.reviewerName} ${r.decision === "Approved" ? "approved" : "requested changes to"} ${d.name} (V${r.versionNumber}).`, d.project, "deliverable", d.id]
            });
        }
    }

    for (const r of data.requests) {
        const d = data.deliverables.find((x) => x.id === r.deliverable);

        if (!d) continue;

        events.push({ at: r.created, label: ["Change Request Created", r.title, d.project, "change-request", r.id] });

        if (r.status === "Resolved") events.push({ at: r.updates[0]?.date ?? r.date, label: ["Change Request Resolved", r.title, d.project, "change-request", r.id] });
    }

    events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    data.activity.splice(0, data.activity.length, ...events.map((ev) => [ev.label[0], ev.label[1], fmt(ev.at) || ev.at, ev.label[2], ev.label[3], ev.label[4]]));
}

/* Keeps the raw ISO date next to the formatted one so the activity feed can sort. */
function stampRawDates(detail, d) {
    for (const v of detail.versions ?? []) {
        const mapped = d.versions.find((x) => x.id === v.id);

        if (mapped) mapped.rawDate = v.publishedAt ?? v.createdAt;
    }
}

function putDeliverable(detail, projectIdx, plainComments = []) {
    const d = toDeliverable(detail, projectIdx, plainComments);

    stampRawDates(detail, d);

    const at = data.deliverables.findIndex((x) => x.id === d.id);

    if (at >= 0) data.deliverables[at] = d; else data.deliverables.push(d);

    data.requests = data.requests.filter((r) => r.deliverable !== d.id);
    data.requests.push(...toRequests(detail, d));

    return d;
}

/* ---------- loading ---------- */

const fetchDeliverable = (id) => call((api) => (meta.portal ? api.portal.deliverable(id) : api.deliverables.get(id)));
const fetchDeliverableComments = (id) => call((api) => api.deliverables.comments(id)).catch(() => []);

async function loadMilestones(projectIds) {
    milestones.clear();
    const lists = await Promise.all(projectIds.map((id) => call((api) => (meta.portal ? api.portal.milestones(id) : api.projects.milestones(id))).catch(() => [])));

    lists.forEach((list, idx) => {
        milestones.set(idx, (list ?? []).map((m) => [
            m.title,
            m.description ?? "",
            fmtDateOnly(m.dueDate) || "No due date",
            m.status === "Completed" ? 100 : (m.progressPercent ?? 0),
            m.status,
            m.id
        ]));
    });
}

async function loadDeliverables(projectIds) {
    const lists = await Promise.all(projectIds.map((id) => call((api) => (meta.portal
        ? api.portal.project(id).then((r) => r.deliverables)
        : api.deliverables.list(id)))));
    const summaries = lists.flatMap((list, i) => (list ?? []).map((s) => ({ id: s.id, projectId: projectIds[i] })));
    const [details, commentLists] = await Promise.all([
        Promise.all(summaries.map((s) => fetchDeliverable(s.id))),
        Promise.all(summaries.map((s) => fetchDeliverableComments(s.id)))
    ]);

    data.deliverables.length = 0;
    data.requests.length = 0;
    details.forEach((detail, i) => putDeliverable(detail, projectIndex(summaries[i].projectId), commentLists[i]));

    /* portal progress = share of the project's published deliverables that are approved */
    projects.forEach((p, i) => {
        const list = data.deliverables.filter((d) => d.project === i && d.status !== "Archived");

        if (meta.portal || !p.progress) p.progress = list.length ? Math.round((list.filter((d) => d.status === "Approved").length / list.length) * 100) : 0;
    });
    rebuildDerived();

    if (meta.portal) {
        const feed = await call((api) => api.portal.activity({ page: 1, pageSize: 100 })).catch(() => null);
        const items = feed?.items ?? [];

        if (items.length) {
            data.requests.sort((a, b) => Date.parse(a.created) - Date.parse(b.created));
            data.requests.forEach((r, i) => { r.no = i + 1; });
            data.requests.reverse();

            const mapped = items.map((ev) => {
                const pIdx = projectIndex(ev.projectId);
                const d = data.deliverables.find((x) => x.project === pIdx);
                const kind = ev.actionType?.toLowerCase().includes("changerequest") ? "change-request" : "deliverable";

                return [ev.actionType || "Update", ev.summary || "", fmt(ev.createdAt) || ev.createdAt, pIdx >= 0 ? pIdx : 0, kind, d?.id];
            });

            data.activity.splice(0, data.activity.length, ...mapped);
        }
    }
}

export async function load() {
    const session = getSession();

    meta.portal = session?.workspaceType === "client";
    meta.workspaceId = session?.workspaceId ?? null;

    if (meta.portal) {
        const list = await call((api) => api.portal.projects());

        projects.splice(0, projects.length, ...list.map(toPortalProject));
        data.clients.length = 0;
    } else {
        const workspaceId = meta.workspaceId;
        const [projectList, clientList] = await Promise.all([
            allPages((paging) => call((api) => api.projects.list(workspaceId, { ...paging, archived: false }))),
            allPages((paging) => call((api) => api.clients.list({ workspaceId, ...paging })))
        ]);

        projects.splice(0, projects.length, ...projectList.map(toStaffProject));

        const details = await Promise.all(clientList.map((c) => call((api) => api.clients.get(c.id))));

        data.clients.splice(0, data.clients.length, ...details.map(toClient));
    }

    const projectIds = projects.map((p) => p.id);

    await Promise.all([loadDeliverables(projectIds), loadMilestones(projectIds)]);
    meta.loaded = true;
}

/* ---------- files ---------- */

export async function fileUrl(versionId) {
    if (!blobUrls.has(versionId)) {
        const deliverableId = fileOwners.get(versionId);
        const result = await call((api) => (meta.portal ? api.portal.download(deliverableId, versionId) : api.deliverables.download(deliverableId, versionId)));

        blobUrls.set(versionId, { href: URL.createObjectURL(result.blob), name: result.fileName ?? "deliverable" });
    }

    return blobUrls.get(versionId);
}

/* ---------- writes: clients ---------- */

function upsertClient(detail) {
    const c = toClient(detail);
    const at = data.clients.findIndex((x) => x.id === c.id);

    if (at >= 0) data.clients[at] = c; else data.clients.push(c);

    return c;
}

export async function saveClient(existing, form) {
    const workspaceId = meta.workspaceId;
    const fields = { displayName: form.name, companyName: form.company || null, contactEmail: form.email || null, phone: form.phone || null, notes: form.notes || null };
    let id = existing?.id;

    if (existing) {
        await call((api) => api.clients.update(id, fields));
    } else {
        id = (await call((api) => api.clients.create({ workspaceId, ...fields }))).id;
    }

    const contact = { fullName: form.name, email: form.email || null, phone: form.phone || null, title: form.role || null, isPrimary: true };

    if (existing?.contactId) await call((api) => api.clients.updateContact(id, existing.contactId, contact));
    else await call((api) => api.clients.addContact(id, contact));

    const want = new Set(form.projects.map((i) => projects[i]?.id).filter(Boolean));
    const have = new Set((existing?.projects ?? []).map((i) => projects[i]?.id).filter(Boolean));

    for (const projectId of want) if (!have.has(projectId)) await call((api) => api.clients.grantProject(id, projectId));
    for (const projectId of have) if (!want.has(projectId)) await call((api) => api.clients.revokeProject(id, projectId));

    return upsertClient(await call((api) => api.clients.get(id)));
}

export async function archiveClient(c) {
    await call((api) => api.clients.update(c.id, { status: "Archived" }));

    return upsertClient(await call((api) => api.clients.get(c.id)));
}

export async function inviteClient(c, projectIdxs, expiryDays) {
    const have = new Set(c.projects.map((i) => projects[i]?.id));

    for (const i of projectIdxs) {
        const projectId = projects[i]?.id;

        if (projectId && !have.has(projectId)) await call((api) => api.clients.grantProject(c.id, projectId));
    }

    await call((api) => api.clients.invite(c.id, expiryDays ? { email: c.email, expiryDays: Number(expiryDays) } : c.email));

    return upsertClient(await call((api) => api.clients.get(c.id)));
}

/* ---------- writes: deliverables, reviews, change requests ---------- */

async function reload(deliverableId, projectIdx) {
    const [detail, plainComments] = await Promise.all([fetchDeliverable(deliverableId), fetchDeliverableComments(deliverableId)]);
    const d = putDeliverable(detail, projectIdx, plainComments);

    rebuildDerived();

    return d;
}

export async function addComment(d, text) {
    await call((api) => api.deliverables.addComment(d.id, { body: text, isInternal: false }));

    return reload(d.id, d.project);
}

export async function createDeliverable(projectIdx, title, description) {
    const created = await call((api) => api.deliverables.create(projects[projectIdx].id, { title, description: description || null }));

    return reload(created.id, projectIdx);
}

export async function submitVersion(d, { notes, file, share }) {
    const version = await call((api) => api.deliverables.uploadVersion(d.id, file, notes));

    if (share) await call((api) => api.deliverables.publish(d.id, version.id));

    const fresh = await reload(d.id, d.project);

    return fresh.versions.find((v) => v.id === version.id) ?? fresh.versions[0];
}

export async function createChangeRequest(d, v, title, text, priority = "Medium") {
    const body = { title, priority: priority || "Medium", description: text || title, versionId: v?.id ?? null };
    const created = await call((api) => (meta.portal
        ? api.portal.openChangeRequest(d.id, body, v?.id)
        : api.deliverables.createChangeRequest(d.id, body)));

    await reload(d.id, d.project);

    return created.id;
}

export async function setRequestStatus(r, uiStatus) {
    const status = REQUEST_STATUS_API[uiStatus];
    const d = data.deliverables.find((x) => x.id === r.deliverable);

    await call((api) => api.deliverables.updateChangeRequest(r.id, { status, resolutionNote: null }));
    await reload(r.deliverable, d.project);
}

/** Client users only. "Request changes" makes the server open the change request itself. */
export async function submitReview(d, v, decision, text) {
    if (decision === "Approved") await call((api) => api.portal.approve(d.id, v.id, text || null));
    else await call((api) => api.portal.requestChanges(d.id, v.id, text));

    const before = new Set(data.requests.map((r) => r.id));

    await reload(d.id, d.project);

    return data.requests.find((r) => !before.has(r.id) && r.deliverable === d.id)?.id ?? null;
}
