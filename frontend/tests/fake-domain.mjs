const TODAY = new Date(); // fixtures are relative to the real current day
/* In-memory stand-in for the workspace / project / task / time ... endpoints.
   Plugged into fake-api.mjs. It follows the C# DTO shapes (camelCase JSON,
   string enums, PagedResult envelope) so the live adapters can be tested
   without SQL Server. It is a test double: it does not model permissions. */

let counter = 0;
export const guid = (prefix = "a") => {
    counter += 1;

    return `${prefix.padEnd(8, "0").slice(0, 8)}-0000-4000-8000-${String(counter).padStart(12, "0")}`;
};

const iso = (daysAgo = 0) => new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth(), TODAY.getUTCDate(), 9, 0) - daysAgo * 86400000).toISOString();
const dateOnly = (offset = 0) => new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth(), TODAY.getUTCDate()) + offset * 86400000).toISOString().slice(0, 10);

export function seedDomain(state) {
    counter = 0;

    const me = state.user;
    const people = [
        { userId: me.id, fullName: me.fullName, email: me.email, avatarUrl: null, role: "Owner", joinedAt: iso(60), isOwner: true },
        { userId: guid("user"), fullName: "Ahmed Reda", email: "ahmed@example.com", avatarUrl: null, role: "Admin", joinedAt: iso(40), isOwner: false },
        { userId: guid("user"), fullName: "Alaa Essam", email: "alaa@example.com", avatarUrl: null, role: "Member", joinedAt: iso(30), isOwner: false },
        { userId: guid("user"), fullName: "Eman Said", email: "eman@example.com", avatarUrl: null, role: "Viewer", joinedAt: iso(10), isOwner: false }
    ];
    const wsId = guid("work");

    const workspace = {
        id: wsId, name: "Creative Studio", slug: "creative-studio", type: "Freelancer", description: "Client work and creative projects.",
        iconUrl: null, timeZone: "Africa/Cairo", currency: "EGP", isArchived: false, archivedAt: null,
        ownerId: me.id, ownerName: me.fullName, myRole: "Owner", permittedActions: ["manage"], createdAt: iso(60), updatedAt: iso(1), rowVersion: "AAAA"
    };

    const mkProject = (name, status, priority, daysLeft, done, total) => ({
        id: guid("proj"), workspaceId: wsId, workspaceName: workspace.name, name, description: `${name} description.`, status, priority,
        visibility: "Workspace", startDate: dateOnly(-30), dueDate: dateOnly(daysLeft), budgetAmount: null, currency: "EGP", isArchived: false, archivedAt: null,
        createdById: me.id, createdByName: me.fullName, myPermission: "Manage", permittedActions: ["manage"], createdAt: iso(30), updatedAt: iso(1), rowVersion: "BBBB",
        _done: done, _total: total, _members: [{ userId: me.id, accessLevel: "Manager" }, { userId: people[2].userId, accessLevel: "Editor" }]
    });

    state.domain = {
        workspaces: [workspace],
        members: { [wsId]: people },
        invitations: { [wsId]: [{ id: guid("invi"), email: "omar@example.com", role: "Member", status: "Pending", expiresAt: iso(-7), createdAt: iso(2), invitedByName: me.fullName, lastSentAt: iso(2), sendCount: 1 }] },
        projects: [
            mkProject("Landing Redesign", "Active", "High", 20, 5, 12),
            mkProject("Brand Refresh", "OnHold", "Medium", 40, 2, 8),
            Object.assign(mkProject("Portfolio Launch", "Completed", "Low", -5, 10, 10), { isArchived: true, archivedAt: iso(3) })
        ],
        activity: []
    };

    state.workspaces = [{ ...workspace, memberCount: people.length, projectCount: 2, isArchived: false }];
    state.signedIn = true;
    state.csrf = "csrf-seed";

    seedWork(state);
}

/* Extended by later families (tasks, time, ...). */
const seeders = [];
export const registerSeeder = (fn) => seeders.push(fn);
function seedWork(state) { seeders.forEach((fn) => fn(state)); }

const page = (items, query) => {
    const size = Math.min(Number(query.pageSize) || 20, 100);
    const number = Number(query.page) || 1;

    return { items: items.slice((number - 1) * size, number * size), page: number, pageSize: size, totalCount: items.length };
};

const summary = (p) => ({
    id: p.id, workspaceId: p.workspaceId, workspaceName: p.workspaceName, name: p.name, description: p.description, status: p.status, priority: p.priority,
    visibility: p.visibility, startDate: p.startDate, dueDate: p.dueDate, isArchived: p.isArchived, taskCount: p._total, completedTaskCount: p._done,
    progressPercent: p._total ? Math.round((p._done / p._total) * 100) : 0, memberCount: p._members.length, createdAt: p.createdAt, updatedAt: p.updatedAt
});

const detail = (p) => Object.fromEntries(Object.entries(p).filter(([key]) => !key.startsWith("_")));

export function projectMemberDtos(state, project) {
    const everyone = state.domain.members[project.workspaceId];

    return project._members.map((m) => {
        const person = everyone.find((x) => x.userId === m.userId);

        return { userId: m.userId, fullName: person.fullName, email: person.email, avatarUrl: null, accessLevel: m.accessLevel, workspaceRole: person.role, addedAt: iso(5) };
    });
}

/** Returns true when the request was handled. */
export function handleDomain(ctx) {
    const { method, path, query, body, state, ok, fail, requireAuth, requireFields } = ctx;
    const d = state.domain;
    const route = `${method} ${path}`;
    let m;

    if (route === "GET /workspaces" && d) {
        if (!requireAuth()) return true;
        const archived = query.archived === "true";
        const list = d.workspaces.filter((w) => w.isArchived === archived).map((w) => ({
            id: w.id, name: w.name, slug: w.slug, type: w.type, description: w.description, iconUrl: w.iconUrl, timeZone: w.timeZone, currency: w.currency,
            isArchived: w.isArchived, myRole: w.myRole, memberCount: d.members[w.id].length, projectCount: d.projects.filter((p) => p.workspaceId === w.id && !p.isArchived).length,
            createdAt: w.createdAt, updatedAt: w.updatedAt
        }));

        ok(ctx.res, page(list, query));

        return true;
    }

    if (!d) return false;

    if (route === "POST /workspaces") {
        if (!requireAuth() || !requireFields(["name"])) return true;
        if (!["Personal", "Freelancer", "Team", "Company"].includes(body.type)) { fail(ctx.res, 400, "validation_failed", "bad type", { type: ["Unknown workspace type."] }); return true; }
        if (d.workspaces.some((x) => x.name.toLowerCase() === String(body.name).toLowerCase())) { fail(ctx.res, 409, "conflict", "A workspace with this name already exists."); return true; }
        const w = {
            id: guid("work"), name: body.name, slug: String(body.name).toLowerCase().replace(/[^a-z0-9]+/g, "-"), type: body.type, description: body.description ?? null, iconUrl: null,
            timeZone: body.timeZone ?? "UTC", currency: body.currency ?? "EGP", isArchived: false, archivedAt: null, ownerId: state.user.id, ownerName: state.user.fullName, myRole: "Owner",
            permittedActions: ["manage"], createdAt: iso(0), updatedAt: iso(0), rowVersion: "DDDD"
        };

        d.workspaces.push(w);
        d.members[w.id] = [{ userId: state.user.id, fullName: state.user.fullName, email: state.user.email, avatarUrl: null, role: "Owner", joinedAt: iso(0), isOwner: true }];
        d.invitations[w.id] = [];
        state.workspaces.push({ ...w, memberCount: 1, projectCount: 0 });
        ok(ctx.res, w, 201);

        return true;
    }

    if ((m = /^GET \/workspaces\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const w = d.workspaces.find((x) => x.id === m[1]);

        if (!w) { fail(ctx.res, 404, "not_found", "Workspace not found."); return true; }
        ok(ctx.res, w);

        return true;
    }

    if ((m = /^PATCH \/workspaces\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const w = d.workspaces.find((x) => x.id === m[1]);

        if (!w) { fail(ctx.res, 404, "not_found", "Workspace not found."); return true; }
        if (body.name !== undefined && String(body.name).length < 2) { fail(ctx.res, 400, "validation_failed", "bad name", { name: ["The field Name must be a string with a minimum length of 2."] }); return true; }
        Object.assign(w, Object.fromEntries(Object.entries(body).filter(([k, v]) => ["name", "type", "description", "timeZone", "currency"].includes(k) && v !== undefined)), { updatedAt: iso(0) });
        ok(ctx.res, w);

        return true;
    }

    if ((m = /^POST \/workspaces\/([^/]+)\/(archive|restore)$/.exec(route))) {
        if (!requireAuth()) return true;
        const w = d.workspaces.find((x) => x.id === m[1]);

        w.isArchived = m[2] === "archive";
        state.workspaces = state.workspaces.map((x) => (x.id === w.id ? { ...x, isArchived: w.isArchived } : x));
        ok(ctx.res, w);

        return true;
    }

    if ((m = /^GET \/workspaces\/([^/]+)\/overview$/.exec(route))) {
        if (!requireAuth()) return true;
        const w = d.workspaces.find((x) => x.id === m[1]);
        const projects = d.projects.filter((p) => p.workspaceId === w.id);

        ok(ctx.res, {
            workspace: w,
            counts: { projects: projects.length, activeProjects: projects.filter((p) => !p.isArchived).length, archivedProjects: projects.filter((p) => p.isArchived).length, members: d.members[w.id].length, openTasks: 7, completedTasks: 17, overdueTasks: 1, clients: 2 },
            recentActivity: d.activity.filter((a) => a.workspaceId === w.id).slice(0, 10)
        });

        return true;
    }

    if ((m = /^GET \/workspaces\/([^/]+)\/activity$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(ctx.res, page(d.activity.filter((a) => a.workspaceId === m[1]), query));

        return true;
    }

    if ((m = /^GET \/workspaces\/([^/]+)\/members$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(ctx.res, page(d.members[m[1]] ?? [], query));

        return true;
    }

    if ((m = /^PATCH \/workspaces\/([^/]+)\/members\/([^/]+)$/.exec(route))) {
        if (!requireAuth() || !requireFields(["role"])) return true;
        if (!["Admin", "Member", "Viewer"].includes(body.role)) { fail(ctx.res, 400, "validation_failed", "bad role", { role: ["Unknown role."] }); return true; }
        const person = d.members[m[1]].find((x) => x.userId === m[2]);

        if (person.isOwner) { fail(ctx.res, 409, "conflict", "The owner's role cannot be changed."); return true; }
        person.role = body.role;
        ok(ctx.res, person);

        return true;
    }

    if ((m = /^DELETE \/workspaces\/([^/]+)\/members\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        d.members[m[1]] = d.members[m[1]].filter((x) => x.userId !== m[2]);
        ctx.res.writeHead(204, ctx.cors());
        ctx.res.end();

        return true;
    }

    if ((m = /^GET \/workspaces\/([^/]+)\/invitations$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(ctx.res, page(d.invitations[m[1]] ?? [], query));

        return true;
    }

    if ((m = /^POST \/workspaces\/([^/]+)\/invitations$/.exec(route))) {
        if (!requireAuth() || !requireFields(["email", "role"])) return true;
        if (!["Admin", "Member", "Viewer"].includes(body.role)) { fail(ctx.res, 400, "validation_failed", "bad role", { role: ["Unknown role."] }); return true; }
        if (state.inviteFailFor.has(body.email)) { fail(ctx.res, 409, "conflict", "already invited"); return true; }
        const inv = { id: guid("invi"), email: body.email, role: body.role, status: "Pending", expiresAt: iso(-7), createdAt: iso(0), invitedByName: state.user.fullName, lastSentAt: iso(0), sendCount: 1 };

        (d.invitations[m[1]] ??= []).unshift(inv);
        ok(ctx.res, inv, 201);

        return true;
    }

    if ((m = /^POST \/workspaces\/([^/]+)\/invitations\/([^/]+)\/resend$/.exec(route))) {
        if (!requireAuth()) return true;
        const inv = d.invitations[m[1]].find((x) => x.id === m[2]);

        inv.sendCount += 1; inv.status = "Pending"; inv.lastSentAt = iso(0); inv.expiresAt = iso(-7);
        ok(ctx.res, inv);

        return true;
    }

    if ((m = /^DELETE \/workspaces\/([^/]+)\/invitations\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const inv = d.invitations[m[1]].find((x) => x.id === m[2]);

        inv.status = "Revoked";
        ctx.res.writeHead(204, ctx.cors());
        ctx.res.end();

        return true;
    }

    if (route === "PUT /workspaces/icon") return false;

    /* ---------- projects ---------- */

    if ((m = /^GET \/workspaces\/([^/]+)\/projects$/.exec(route)) || route === "GET /projects") {
        if (!requireAuth()) return true;
        const archived = query.archived === "true";
        const ws = m?.[1] ?? query.workspaceId;
        let list = d.projects.filter((p) => (!ws || p.workspaceId === ws) && p.isArchived === archived);

        if (query.status) list = list.filter((p) => p.status === query.status);
        if (query.search) list = list.filter((p) => p.name.toLowerCase().includes(String(query.search).toLowerCase()));
        ok(ctx.res, page(list.map(summary), query));

        return true;
    }

    if ((m = /^POST \/workspaces\/([^/]+)\/projects$/.exec(route))) {
        if (!requireAuth() || !requireFields(["name"])) return true;
        if (body.startDate && body.dueDate && body.dueDate < body.startDate) { fail(ctx.res, 400, "validation_failed", "bad dates", { dueDate: ["Due date cannot be before the start date."] }); return true; }
        const w = d.workspaces.find((x) => x.id === m[1]);
        const people = d.members[w.id];
        const project = {
            id: guid("proj"), workspaceId: w.id, workspaceName: w.name, name: body.name, description: body.description ?? null, status: body.status ?? "Planning", priority: body.priority ?? "Medium",
            visibility: body.visibility ?? "Workspace", startDate: body.startDate ?? null, dueDate: body.dueDate ?? null, budgetAmount: body.budgetAmount ?? null, currency: w.currency, isArchived: false, archivedAt: null,
            createdById: state.user.id, createdByName: state.user.fullName, myPermission: "Manage", permittedActions: ["manage"], createdAt: iso(0), updatedAt: iso(0), rowVersion: "CCCC",
            _done: 0, _total: 0, _members: [{ userId: state.user.id, accessLevel: "Manager" }, ...(body.memberIds ?? []).filter((id) => id !== state.user.id && people.some((x) => x.userId === id)).map((id) => ({ userId: id, accessLevel: "Editor" }))]
        };

        d.projects.push(project);
        ok(ctx.res, detail(project), 201);

        return true;
    }

    if ((m = /^(GET|PATCH) \/projects\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const p = d.projects.find((x) => x.id === m[2]);

        if (!p) { fail(ctx.res, 404, "not_found", "Project not found."); return true; }

        if (m[1] === "PATCH") {
            if (body.name !== undefined && String(body.name).length < 2) { fail(ctx.res, 400, "validation_failed", "bad name", { name: ["The field Name must be a string with a minimum length of 2."] }); return true; }
            Object.assign(p, Object.fromEntries(Object.entries(body).filter(([k, v]) => ["name", "description", "status", "priority", "visibility", "startDate", "dueDate"].includes(k) && v !== undefined)), { updatedAt: iso(0) });
            if (body.clearStartDate) p.startDate = null;
            if (body.clearDueDate) p.dueDate = null;
        }
        ok(ctx.res, detail(p));

        return true;
    }

    if ((m = /^POST \/projects\/([^/]+)\/(archive|restore)$/.exec(route))) {
        if (!requireAuth()) return true;
        const p = d.projects.find((x) => x.id === m[1]);

        p.isArchived = m[2] === "archive"; p.archivedAt = p.isArchived ? iso(0) : null;
        ok(ctx.res, detail(p));

        return true;
    }

    if ((m = /^GET \/projects\/([^/]+)\/overview$/.exec(route))) {
        if (!requireAuth()) return true;
        const p = d.projects.find((x) => x.id === m[1]);

        ok(ctx.res, {
            project: detail(p), progressPercent: p._total ? Math.round((p._done / p._total) * 100) : 0,
            tasks: { total: p._total, open: p._total - p._done, completed: p._done, overdue: 0, dueThisWeek: 1, unassigned: 0, byStatus: [{ status: "Todo", count: 3 }, { status: "InProgress", count: p._total - p._done - 3 }, { status: "Done", count: p._done }] },
            members: projectMemberDtos(state, p), recentActivity: d.activity.filter((a) => a.projectId === p.id).slice(0, 10), trackedSeconds: 7200, deliverableCount: 0
        });

        return true;
    }

    if ((m = /^GET \/projects\/([^/]+)\/activity$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(ctx.res, page(d.activity.filter((a) => a.projectId === m[1]), query));

        return true;
    }

    if ((m = /^GET \/projects\/([^/]+)\/members$/.exec(route))) {
        if (!requireAuth()) return true;
        ok(ctx.res, projectMemberDtos(state, d.projects.find((x) => x.id === m[1])));

        return true;
    }

    if ((m = /^POST \/projects\/([^/]+)\/members$/.exec(route))) {
        if (!requireAuth() || !requireFields(["userId"])) return true;
        const p = d.projects.find((x) => x.id === m[1]);

        if (p._members.some((x) => x.userId === body.userId)) { fail(ctx.res, 409, "conflict", "Already a project member."); return true; }
        p._members.push({ userId: body.userId, accessLevel: body.accessLevel ?? "Editor" });
        ok(ctx.res, projectMemberDtos(state, p).find((x) => x.userId === body.userId), 201);

        return true;
    }

    if ((m = /^(PATCH|DELETE) \/projects\/([^/]+)\/members\/([^/]+)$/.exec(route))) {
        if (!requireAuth()) return true;
        const p = d.projects.find((x) => x.id === m[2]);

        if (m[1] === "DELETE") {
            p._members = p._members.filter((x) => x.userId !== m[3]);
            ctx.res.writeHead(204, ctx.cors());
            ctx.res.end();

            return true;
        }
        p._members.find((x) => x.userId === m[3]).accessLevel = body.accessLevel;
        ok(ctx.res, projectMemberDtos(state, p).find((x) => x.userId === m[3]));

        return true;
    }

    return false;
}
