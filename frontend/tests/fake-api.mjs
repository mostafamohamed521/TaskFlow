/* A tiny in-memory stand-in for the TaskFlow API used by the adapter tests.
   It enforces the same request shapes as the C# DTOs (required fields, enum
   names, CSRF header on unsafe methods) and returns the same envelope. It does
   NOT model cookies; "signed in" is a flag the test can flip. */

import http from "node:http";
import { handleDomain, seedDomain } from "./fake-domain.mjs";
import { handleTasks } from "./fake-tasks.mjs";
import { handleReports } from "./fake-reports.mjs";
import { handleTime } from "./fake-time.mjs";
import { handleClientsAndExtras } from "./fake-clients-and-extras.mjs";

export function startFakeApi({ port = 0 } = {}) {
    const log = [];
    const state = {
        signedIn: false,
        csrf: "csrf-1",
        user: { id: "11111111-1111-1111-1111-111111111111", email: "mona@example.com", fullName: "Mona Adel", emailConfirmed: true, jobTitle: null, avatarUrl: null, createdAt: "2026-01-01T00:00:00Z", lastLoginAt: null },
        phoneNumber: null,
        workspaces: [],
        prefs: { timeZone: "UTC", currency: "EGP", language: "en", theme: "System", weekStartsOn: "Sunday" },
        notif: { notifyTaskAssigned: true, notifyTaskComments: true, notifyInvitations: true, notifyDeliverables: true, notifyProjectMembership: true },
        inviteFailFor: new Set(),
        teamInvitation: { workspaceId: "22222222-2222-2222-2222-222222222222", workspaceName: "Globiq Team", workspaceType: "Team", role: "Member", invitedByName: "Ahmed", emailMasked: "te**@demo.example", status: "Pending", expiresAt: "2027-01-01T00:00:00Z" }
    };

    const ok = (res, data, status = 200) => send(res, status, { success: true, message: "ok", code: null, data, errors: null, traceId: "t" });
    const fail = (res, status, code, message, errors = null) => send(res, status, { success: false, message, code, data: null, errors, traceId: "t" });

    let origin = null;

    const cors = () => (origin
        ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Headers": "Content-Type, X-XSRF-TOKEN", "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS", Vary: "Origin" }
        : {});

    function send(res, status, body) {
        res.writeHead(status, { "Content-Type": "application/json", ...cors() });
        res.end(JSON.stringify(body));
    }

    const missing = (body, fields) => fields.filter((field) => body?.[field] === undefined || body?.[field] === null || body?.[field] === "");

    const server = http.createServer(async (req, res) => {
        origin = req.headers.origin ?? null;

        if (req.method === "OPTIONS") {
            res.writeHead(204, cors());
            return res.end();
        }

        const url = new URL(req.url, "http://x");
        const path = url.pathname.replace("/api/v1", "");
        const chunks = [];

        for await (const chunk of req) chunks.push(chunk);

        const raw = Buffer.concat(chunks);
        const isJson = (req.headers["content-type"] || "").includes("json");
        const body = isJson && raw.length ? JSON.parse(raw.toString()) : null;

        log.push({ method: req.method, path, query: Object.fromEntries(url.searchParams), body, csrf: req.headers["x-xsrf-token"] ?? null, contentType: req.headers["content-type"] ?? null });

        const unsafe = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);

        if (path === "/auth/csrf-token") return ok(res, { token: state.csrf, headerName: "X-XSRF-TOKEN" });
        if (unsafe && req.headers["x-xsrf-token"] !== state.csrf) return fail(res, 400, "csrf_invalid", "Invalid antiforgery token.");

        const requireAuth = () => { if (!state.signedIn) { fail(res, 401, "unauthorized", "Please sign in."); return false; } return true; };
        const requireFields = (fields) => {
            const bad = missing(body, fields);
            if (bad.length) { fail(res, 400, "validation_failed", "One or more validation errors occurred.", Object.fromEntries(bad.map((f) => [f, [`The ${f} field is required.`]]))); return false; }
            return true;
        };

        /* Test hook: fills the fake with a signed-in account that has a workspace, projects, tasks ... */
        if (path === "/__fake/seed") {
            seedDomain(state);

            return ok(res, { user: state.user, workspaceId: state.domain.workspaces[0].id, csrfToken: state.csrf, tasks: state.domain.tasks.map((t) => ({ id: t.id, title: t.title })) });
        }
        if (path === "/__fake/seed-client") {
            seedDomain(state);
            state.domain.portalMode = true;
            return ok(res, { user: state.user, csrfToken: state.csrf });
        }
        if (path === "/__fake/signout") { state.signedIn = false; return ok(res, { signedIn: false }); }
        if (path === "/__fake/signin") { state.signedIn = true; return ok(res, { signedIn: true }); }
        if (path === "/__fake/log") return ok(res, log);
        if (path === "/__fake/reset") {
            state.domain = null; state.workspaces = []; state.csrf = "csrf-1"; state.twoFactorEnabled = false; log.length = 0;

            return ok(res, { reset: true });
        }

        const domainContext = { method: req.method, path, query: Object.fromEntries(url.searchParams), body, state, res, ok, fail, requireAuth, requireFields, cors, raw };

        if (state.domain && (handleDomain(domainContext) || handleTasks(domainContext) || handleReports(domainContext) || handleTime(domainContext) || handleClientsAndExtras(domainContext))) return;
        if (!state.domain && handleDomain(domainContext)) return;

        switch (`${req.method} ${path}`) {
            case "POST /auth/register":
                if (!requireFields(["fullName", "email", "password", "confirmPassword"])) return;
                return ok(res, { message: "If the address can be registered, an e-mail was sent." }, 202);
            case "POST /auth/verify-email":
                if (!requireFields(["userId", "token"])) return;
                return body.token === "good" ? ok(res, { message: "Email confirmed." }) : fail(res, 400, "validation_failed", "The confirmation link is invalid or has expired.", { token: ["The confirmation link is invalid or has expired."] });
            case "POST /auth/resend-verification":
                if (!requireFields(["email"])) return;
                return ok(res, { message: "sent" });
            case "POST /auth/login":
                if (!requireFields(["email", "password"])) return;
                if (body.password === "wrong") return fail(res, 401, "invalid_credentials", "Invalid email or password.");
                state.signedIn = true; state.csrf = "csrf-2";
                return ok(res, { user: state.user, csrfToken: state.csrf });
            case "POST /auth/logout": state.signedIn = false; return ok(res, { message: "bye" });
            case "POST /auth/sign-out-everywhere": if (!requireAuth()) return; state.signedIn = false; return ok(res, { message: "signed out everywhere" });
            case "GET /auth/external/providers": return ok(res, { googleEnabled: false });
            case "GET /auth/2fa/status": if (!requireAuth()) return; return ok(res, { enabled: Boolean(state.twoFactorEnabled), recoveryCodesLeft: state.twoFactorEnabled ? 8 : 0 });
            case "POST /auth/2fa/setup": if (!requireAuth()) return; return ok(res, { manualEntryKey: "JBSW Y3DP EHPK 3PXP", authenticatorUri: "otpauth://totp/TaskFlow:mona@example.com?secret=JBSWY3DPEHPK3PXP&issuer=TaskFlow" });
            case "POST /auth/2fa/enable": if (!requireAuth() || !requireFields(["code"])) return; state.twoFactorEnabled = true; return ok(res, { enabled: true, recoveryCodes: ["AAAA-1111", "BBBB-2222"] });
            case "POST /auth/2fa/disable": if (!requireAuth()) return; state.twoFactorEnabled = false; return ok(res, { enabled: false });
            case "POST /auth/2fa/recovery-codes": if (!requireAuth()) return; return ok(res, { recoveryCodes: ["CCCC-3333", "DDDD-4444"] });
            case "POST /auth/step-up": if (!requireAuth()) return; return ok(res, { verified: true });
            case "GET /users/me/sessions": if (!requireAuth()) return; return ok(res, [{ id: "sess-1", userAgent: "Chrome / Windows", ipPrefix: "127.0.0.x", isCurrent: true, createdAt: "2026-12-11T09:00:00Z", lastSeenAt: "2026-12-11T09:05:00Z" }]);
            case "GET /auth/me":
                if (!requireAuth()) return;
                return ok(res, { user: state.user, workspaceCount: state.workspaces.length, pendingInvitationCount: 0, isClientUser: Boolean(state.domain?.portalMode), needsOnboarding: state.workspaces.length === 0 });
            case "POST /auth/forgot-password":
                if (!requireFields(["email"])) return;
                return ok(res, { message: "sent" });
            case "POST /auth/reset-password":
                if (!requireFields(["email", "token", "newPassword", "confirmPassword"])) return;
                return ok(res, { message: "done" });
            case "POST /auth/change-password":
                if (!requireAuth() || !requireFields(["currentPassword", "newPassword", "confirmPassword"])) return;
                return body.currentPassword === "wrong" ? fail(res, 400, "validation_failed", "The current password is incorrect.", { currentPassword: ["The current password is incorrect."] }) : ok(res, { message: "changed" });
            case "GET /workspaces":
                if (!requireAuth()) return;
                return ok(res, { items: state.workspaces, page: 1, pageSize: 1, totalCount: state.workspaces.length });
            case "POST /workspaces": {
                if (!requireAuth() || !requireFields(["name"])) return;
                if (!["Personal", "Freelancer", "Team", "Company"].includes(body.type)) return fail(res, 400, "validation_failed", "bad type", { type: ["Unknown workspace type."] });
                const ws = { id: "33333333-3333-3333-3333-333333333333", name: body.name, slug: "x", type: body.type, description: body.description ?? null, iconUrl: null, timeZone: body.timeZone ?? "UTC", currency: "USD", isArchived: false, myRole: "Owner", memberCount: 1, projectCount: 0 };
                state.workspaces.push(ws);
                return ok(res, ws, 201);
            }
            case "GET /users/me": if (!requireAuth()) return; return ok(res, { ...state.user, phoneNumber: state.phoneNumber });
            case "PATCH /users/me":
                if (!requireAuth()) return;
                if (body.phoneNumber && !/^\+?[0-9][0-9 ()\-.]{3,28}[0-9]$/.test(body.phoneNumber)) return fail(res, 400, "validation_failed", "bad phone", { phoneNumber: ["Enter a valid phone number."] });
                if (body.fullName) state.user.fullName = body.fullName;
                state.user.jobTitle = body.jobTitle || null; state.phoneNumber = body.phoneNumber || null;
                return ok(res, { ...state.user, phoneNumber: state.phoneNumber });
            case "GET /users/me/preferences": if (!requireAuth()) return; return ok(res, state.prefs);
            case "PUT /users/me/preferences":
                if (!requireAuth() || !requireFields(["timeZone", "currency", "language", "theme", "weekStartsOn"])) return;
                if (!["System", "Light", "Dark"].includes(body.theme)) return fail(res, 400, "validation_failed", "bad theme", { theme: ["Unknown theme."] });
                state.prefs = { ...body }; return ok(res, state.prefs);
            case "PUT /users/me/avatar": if (!requireAuth()) return; state.user.avatarUrl = "/api/v1/users/x/avatar"; return ok(res, { avatarUrl: state.user.avatarUrl });
            case "DELETE /users/me/avatar": if (!requireAuth()) return; state.user.avatarUrl = null; res.writeHead(204, cors()); return res.end();
            case "POST /users/me/email":
                if (!requireAuth() || !requireFields(["newEmail", "currentPassword"])) return;
                return body.currentPassword === "wrong" ? fail(res, 400, "validation_failed", "The current password is incorrect.", { currentPassword: ["The current password is incorrect."] }) : ok(res, { message: "sent" });
            case "POST /users/me/export":
                if (!requireAuth()) return;
                return ok(res, { exportedAt: "2026-12-11T09:00:00Z", account: { name: state.user.fullName, email: state.user.email }, workspaces: state.workspaces, preferences: state.prefs, notifications: state.notif });
            case "POST /users/me/delete":
                if (!requireAuth()) return;
                if (body?.confirmation !== "DELETE") return fail(res, 400, "validation_failed", "Type DELETE to confirm.");
                state.signedIn = false;
                return ok(res, { message: "Account deleted." });
            case "GET /users/me/notification-preferences": if (!requireAuth()) return; return ok(res, state.notif);
            case "PUT /users/me/notification-preferences":
                if (!requireAuth() || !requireFields(["notifyTaskAssigned", "notifyTaskComments", "notifyInvitations", "notifyDeliverables", "notifyProjectMembership"])) return;
                state.notif = { ...body }; return ok(res, state.notif);
        }

        let match;

        if ((match = /^GET \/invitations\/(.+)$/.exec(`${req.method} ${path}`))) return ok(res, state.teamInvitation);
        if ((match = /^POST \/invitations\/(.+)\/accept$/.exec(`${req.method} ${path}`))) {
            if (!requireAuth()) return;
            return ok(res, { workspaceId: state.teamInvitation.workspaceId, workspaceName: state.teamInvitation.workspaceName, role: "Member" });
        }
        if ((match = /^POST \/invitations\/(.+)\/reject$/.exec(`${req.method} ${path}`))) { if (!requireAuth()) return; return ok(res, { message: "declined" }); }
        if ((match = /^POST \/workspaces\/([^/]+)\/invitations$/.exec(`${req.method} ${path}`))) {
            if (!requireAuth() || !requireFields(["email", "role"])) return;
            if (!["Admin", "Member", "Viewer"].includes(body.role)) return fail(res, 400, "validation_failed", "bad role", { role: ["Unknown role."] });
            if (state.inviteFailFor.has(body.email)) return fail(res, 409, "conflict", "already invited");
            return ok(res, { id: `inv-${body.email}`, email: body.email, role: body.role, status: "Pending" }, 201);
        }

        fail(res, 404, "not_found", `No fake route for ${req.method} ${path}`);
    });

    return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        state,
        log,
        close: () => new Promise((done) => server.close(done))
    })));
}

/* `node fake-api.mjs 5080` runs it stand-alone (used by the browser check). */
if (process.argv[1] && process.argv[1].endsWith("fake-api.mjs")) {
    const port = Number(process.argv[2] || 5080);
    const instance = await startFakeApi({ port });
    instance.state.signedIn = process.argv.includes("--signed-in");
    console.log(`fake API listening on ${instance.url}`);
    process.on("SIGTERM", () => instance.close().then(() => process.exit(0)));
}
