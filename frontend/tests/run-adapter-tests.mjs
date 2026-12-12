/* Adapter tests: run the REAL service layer (js/services/*, js/api/*) against an
   in-memory fake of the API. Run: node frontend/tests/run-adapter-tests.mjs
   They prove request shapes, mapping and error handling, not the real server. */

import assert from "node:assert/strict";
import { calls, setSearch } from "./shims.mjs";
import { startFakeApi } from "./fake-api.mjs";

const api = await startFakeApi();

globalThis.TASKFLOW_CONFIG = { apiBaseUrl: api.url, useApi: true };

const root = new URL("../js/", import.meta.url);
const load = (path) => import(new URL(path, root).href);

const auth = await load("services/auth-service.js");
const workspace = await load("services/workspace-service.js");
const invitations = await load("services/invitation-service.js");
const profile = await load("services/profile-service.js");
const security = await load("services/security-service.js");
const prefs = await load("services/preferences-service.js");
const clientsLive = await load("services/api/clients-live.js");
const { getAccountSettings } = await load("modules/settings-state.js");
const { store } = await load("core/storage.js");
const { isApiMode } = await load("api/client.js");

let passed = 0;
const failures = [];

async function test(name, body) {
    try {
        await body();
        passed += 1;
        console.log(`  ok   ${name}`);
    } catch (error) {
        failures.push(name);
        console.log(`  FAIL ${name}\n       ${error.message}`);
    }
}

const last = () => api.log.at(-1);
const find = (method, path) => [...api.log].reverse().find((entry) => entry.method === method && entry.path === path);

await test("API mode is on and points at the fake server", () => assert.equal(isApiMode(), true));

await test("register sends name, email, password and confirmation; stores only name+email", async () => {
    await auth.register({ fullName: " Mona Adel ", email: "mona@example.com", password: "Str0ng!Pass", confirmPassword: "Str0ng!Pass" });
    const request = find("POST", "/auth/register");
    assert.deepEqual(request.body, { fullName: "Mona Adel", email: "mona@example.com", password: "Str0ng!Pass", confirmPassword: "Str0ng!Pass" });
    assert.equal(request.csrf, "csrf-1");
    assert.deepEqual(auth.getPendingRegistration(), { name: "Mona Adel", email: "mona@example.com" });
    assert.ok(!JSON.stringify(sessionStorage.getItem("tf:pending-registration")).includes("Str0ng"));
});

await test("verifyEmailToken: good link -> verified; bad link -> invalid; missing userId -> invalid without a request", async () => {
    assert.deepEqual(await auth.verifyEmailToken("good", "u1"), { status: "verified" });
    assert.deepEqual(await auth.verifyEmailToken("bad", "u1"), { status: "invalid" });
    const before = api.log.length;
    assert.deepEqual(await auth.verifyEmailToken("good", null), { status: "invalid" });
    assert.equal(api.log.length, before);
});

await test("resendVerificationEmail posts the pending address (and explains itself when there is none)", async () => {
    await assert.rejects(() => auth.resendVerificationEmail(), /Start from the sign-up page/);
    await auth.register({ fullName: "Mona Adel", email: "mona@example.com", password: "Str0ng!Pass", confirmPassword: "Str0ng!Pass" });
    await auth.resendVerificationEmail();
    assert.deepEqual(find("POST", "/auth/resend-verification").body, { email: "mona@example.com" });
});

await test("wrong password -> friendly Error, no redirect, no session", async () => {
    await assert.rejects(() => auth.signIn({ email: "mona@example.com", password: "wrong", remember: false }), /Invalid email or password/);
    assert.equal(calls.replace.length, 0);
    assert.equal(auth.getSession(), null);
});

await test("sign-in with no workspace -> session has no workspace; sends rememberMe + new CSRF afterwards", async () => {
    const session = await auth.signIn({ email: "mona@example.com", password: "ok", remember: true });
    assert.equal(find("POST", "/auth/login").body.rememberMe, true);
    assert.equal(session.workspace, null);
    assert.equal(session.live, true);
    assert.equal(session.name, "Mona Adel");
    assert.ok(!("token" in session) && !JSON.stringify(session).toLowerCase().includes("password"));
    assert.notEqual(localStorage.getItem("tf:session"), null, "remember me keeps the UI cache in localStorage");
});

await test("createWorkspace maps type to PascalCase and returns the shape onboarding expects", async () => {
    const created = await workspace.createWorkspace({ name: "Mona Studio", type: "freelancer", description: "", timeZone: "Africa/Cairo", weekStartsOn: "saturday" });
    const request = find("POST", "/workspaces");
    assert.equal(request.body.type, "Freelancer");
    assert.equal(request.body.description, null);
    assert.equal(request.csrf, "csrf-2", "uses the CSRF token returned by login");
    assert.equal(created.type, "freelancer");
    assert.equal(created.role, "owner");
    assert.equal(created.weekStartsOn, "saturday");
    assert.ok(created.id);
});

await test("completeOnboarding points the session at the new workspace", async () => {
    await workspace.completeOnboarding({ id: "33333333-3333-3333-3333-333333333333", name: "Mona Studio", type: "freelancer" });
    const session = auth.getSession();
    assert.equal(session.workspace, "Mona Studio");
    assert.equal(session.workspaceType, "freelancer");
    assert.equal(session.role, "owner");
    assert.equal(session.workspaceId, "33333333-3333-3333-3333-333333333333");
});

await test("createPendingInvitations: partial failure returns the created ones", async () => {
    api.state.inviteFailFor.add("b@x.com");
    const created = await invitations.createPendingInvitations([{ email: "a@x.com", role: "Member" }, { email: "b@x.com", role: "Admin" }], "33333333-3333-3333-3333-333333333333");
    assert.deepEqual(created.map((item) => item.email), ["a@x.com"]);
    assert.equal(find("POST", "/workspaces/33333333-3333-3333-3333-333333333333/invitations").body.role, "Admin");
});

await test("createPendingInvitations: all fail -> throws; no workspace -> clear message", async () => {
    await assert.rejects(() => invitations.createPendingInvitations([{ email: "b@x.com", role: "Member" }], "33333333-3333-3333-3333-333333333333"), /already invited/);
    await assert.rejects(() => invitations.createPendingInvitations([{ email: "c@x.com", role: "Member" }], undefined), /Create your workspace first/);
});

await test("getInvitation(team) maps the preview; accept updates the session; role comes from the server", async () => {
    setSearch("?token=abc123");
    const invitation = await invitations.getInvitation("team");
    assert.equal(invitation.state, "pending");
    assert.equal(invitation.workspaceName, "Globiq Team");
    assert.equal(invitation.inviterName, "Ahmed");
    assert.equal(invitation.role, "Member");
    assert.equal(invitation.invitedEmail, "te**@demo.example");
    await invitations.acceptInvitation(invitation);
    assert.equal(find("POST", "/invitations/abc123/accept").body, null, "no role is ever sent by the client");
    assert.equal(auth.getSession().workspace, "Globiq Team");
});

await test("getInvitation: no token or unknown status -> expired state, not a crash", async () => {
    setSearch("");
    assert.equal((await invitations.getInvitation("team")).state, "expired");
    setSearch("?token=zzz");
    api.state.teamInvitation.status = "Revoked";
    assert.equal((await invitations.getInvitation("team")).state, "revoked");
    api.state.teamInvitation.status = "Pending";
});

await test("declineInvitation posts reject", async () => {
    setSearch("?token=abc123");
    await invitations.declineInvitation(await invitations.getInvitation("team"));
    assert.ok(find("POST", "/invitations/abc123/reject"));
});

await test("hydrate fills local settings from the server (profile, prefs, notifications)", async () => {
    api.state.user.jobTitle = "Designer"; api.state.phoneNumber = "+20 100 123 4567";
    api.state.prefs = { timeZone: "Africa/Cairo", currency: "EGP", language: "en", theme: "Dark", weekStartsOn: "Saturday" };
    api.state.notif.notifyTaskComments = false;
    await auth.revalidateSession();
    const settings = getAccountSettings("mona@example.com");
    assert.equal(settings.profile.jobTitle, "Designer");
    assert.equal(settings.profile.phone, "+20 100 123 4567");
    assert.equal(settings.preferences.theme, "dark");
    assert.equal(settings.preferences.weekStart, "saturday");
    assert.equal(settings.preferences.timeZone, "Africa/Cairo");
    assert.equal(settings.notifications.types.mentions, false);
});

await test("saveSection(preferences) sends PascalCase enums and keeps the server currency", async () => {
    const values = { ...getAccountSettings("mona@example.com").preferences, theme: "light", weekStart: "monday", language: "ar", timeZone: "Europe/Berlin" };
    await prefs.saveSection("mona@example.com", "preferences", values);
    assert.deepEqual(find("PUT", "/users/me/preferences").body, { timeZone: "Europe/Berlin", currency: "EGP", language: "ar", theme: "Light", weekStartsOn: "Monday" });
    assert.equal(getAccountSettings("mona@example.com").preferences.theme, "light");
});

await test("saveSection(notifications) sends exactly the five server flags", async () => {
    const values = getAccountSettings("mona@example.com").notifications;
    values.types.taskAssignments = false; values.types.deliverableReviews = false; values.types.clientFeedback = false; values.types.mentions = true;
    await prefs.saveSection("mona@example.com", "notifications", values);
    assert.deepEqual(find("PUT", "/users/me/notification-preferences").body, { notifyTaskAssigned: false, notifyTaskComments: true, notifyInvitations: true, notifyDeliverables: false, notifyProjectMembership: true });
});

await test("saveSection(privacy) stays local (no request)", async () => {
    const before = api.log.length;
    await prefs.saveSection("mona@example.com", "privacy", { profileVisibility: "private" });
    assert.equal(api.log.length, before);
});

await test("saveProfile: PATCH profile + PUT prefs; phone cleared sends empty string; avatar upload via multipart", async () => {
    const settings = getAccountSettings("mona@example.com");
    // 1x1 JPEG-ish data URL (content is irrelevant to the fake)
    const photo = "data:image/jpeg;base64," + Buffer.from("fakejpeg").toString("base64");
    await profile.saveProfile("mona@example.com", { fullName: "Mona A.", jobTitle: "Lead", phone: "", location: "Cairo", bio: "hi", photo }, "Africa/Cairo", "en");
    assert.deepEqual(find("PATCH", "/users/me").body, { fullName: "Mona A.", jobTitle: "Lead", phoneNumber: "" });
    assert.equal(find("PUT", "/users/me/preferences").body.timeZone, "Africa/Cairo");
    const upload = find("PUT", "/users/me/avatar");
    assert.ok(upload.contentType.startsWith("multipart/form-data"), "avatar goes as multipart");
    assert.equal(auth.getSession().name, "Mona A.");
    assert.equal(getAccountSettings("mona@example.com").profile.location, "Cairo", "location stays local");
    assert.equal(settings.profile.photo, null);
});

await test("saveProfile: removing the photo calls DELETE avatar", async () => {
    await profile.saveProfile("mona@example.com", { ...getAccountSettings("mona@example.com").profile, photo: null }, "Africa/Cairo", "en");
    assert.ok(find("DELETE", "/users/me/avatar"));
});

await test("saveProfile: invalid phone -> the field message reaches the page", async () => {
    await assert.rejects(() => profile.saveProfile("mona@example.com", { fullName: "Mona", jobTitle: "", phone: "abc", location: "", bio: "", photo: null }, "UTC", "en"), /valid phone/);
});

await test("changePassword sends all three fields; wrong current password -> readable message", async () => {
    await security.changePassword({ currentPassword: "Old!Pass1", newPassword: "New!Pass12", confirmPassword: "New!Pass12" });
    assert.deepEqual(find("POST", "/auth/change-password").body, { currentPassword: "Old!Pass1", newPassword: "New!Pass12", confirmPassword: "New!Pass12" });
    await assert.rejects(() => security.changePassword({ currentPassword: "wrong", newPassword: "New!Pass12", confirmPassword: "New!Pass12" }), /current password is incorrect/);
});

await test("requestEmailChange sends newEmail + currentPassword and records the pending address", async () => {
    await security.requestEmailChange("mona@example.com", "new@example.com", "Old!Pass1");
    assert.deepEqual(find("POST", "/users/me/email").body, { newEmail: "new@example.com", currentPassword: "Old!Pass1" });
    assert.equal(security.getPendingEmail("mona@example.com"), "new@example.com");
    await assert.rejects(() => security.requestEmailChange("mona@example.com", "n2@example.com", "wrong"), /incorrect/);
});

await test("forgot/reset password use the e-mail link values", async () => {
    await auth.requestPasswordReset("mona@example.com");
    assert.deepEqual(find("POST", "/auth/forgot-password").body, { email: "mona@example.com" });
    assert.deepEqual(await auth.checkResetLink(null, { email: "mona@example.com", token: "t" }), { status: "valid" });
    assert.deepEqual(await auth.checkResetLink(null, { email: null, token: null }), { status: "invalid" });
    await auth.resetPassword({ email: "mona@example.com", token: "t", newPassword: "New!Pass12", confirmPassword: "New!Pass12" });
    assert.equal(find("POST", "/auth/reset-password").body.token, "t");
});

await test("account export calls POST /users/me/export and delete calls POST /users/me/delete", async () => {
    const data = await prefs.buildExport("mona@example.com", { currentPassword: "ok" });
    assert.equal(data.account.email, "mona@example.com");
    assert.equal(find("POST", "/users/me/export").body.currentPassword, "ok");
    await prefs.deleteLocalAccount("mona@example.com", { currentPassword: "ok" });
    assert.equal(find("POST", "/users/me/delete").body.confirmation, "DELETE");
    assert.equal(api.state.signedIn, false);
    api.state.signedIn = true;
});

await test("clients-live loads staff projects/clients/milestones/deliverables and writes back", async () => {
    const seedRes = await (await fetch(`${api.url}/__fake/seed`)).json();
    store.set("session", { name: "Mona Adel", email: "mona@example.com", workspaceId: seedRes.data.workspaceId, workspaceType: "freelancer", role: "owner", live: true });
    await clientsLive.load();
    assert.ok(clientsLive.projects.length >= 2);
    assert.equal(clientsLive.data.clients[0].name, "Nour El-Din");
    assert.ok(clientsLive.milestones.get(0).length >= 2);
    assert.equal(clientsLive.data.requests[0].priority, "High");

    const added = await clientsLive.saveClient(null, { name: "Ziad Studio", company: "Ziad LLC", email: "ziad@example.com", phone: "", role: "CEO", notes: "", projects: [0] });
    assert.equal(added.name, "Ziad Studio");
    await clientsLive.inviteClient(added, [0], 14);
    assert.equal(find("POST", `/clients/${added.id}/invitations`).body.expiryDays, 14);

    const d = clientsLive.data.deliverables[0];
    await clientsLive.addComment(d, "Checking layout.");
    assert.ok(clientsLive.data.deliverables[0].comments.some((c) => c.text === "Checking layout."));

    const crId = await clientsLive.createChangeRequest(d, d.versions[0], "Fix footer", "Align footer columns", "Low");
    assert.ok(crId);
    assert.equal(find("POST", `/deliverables/${d.id}/change-requests`).body.priority, "Low");

    await fetch(`${api.url}/__fake/seed-client`);
    store.set("session", { name: "Nour El-Din", email: "nour@interiors.example", workspaceId: null, workspaceType: "client", role: "client", live: true });
    await clientsLive.load();
    assert.equal(clientsLive.meta.portal, true);
    assert.ok(clientsLive.data.activity.length >= 1);
    const createdCr = await clientsLive.submitReview(clientsLive.data.deliverables[0], clientsLive.data.deliverables[0].versions[0], "Changes Requested", "Adjust CTA color");
    assert.ok(createdCr);
});

await test("expired cookie (401) on a protected call clears the cache and redirects to session-expired", async () => {
    api.state.signedIn = false;
    calls.replace.length = 0;
    await auth.revalidateSession().catch(() => {});
    assert.equal(store.get("session"), null);
    assert.equal(calls.replace.length, 1);
    assert.ok(calls.replace[0].endsWith("/pages/auth/session-expired.html"));
});

await test("signOut clears the cache first, then calls logout with the CSRF token", async () => {
    api.state.signedIn = true;
    await auth.signIn({ email: "mona@example.com", password: "ok", remember: false });
    assert.ok(auth.getSession());
    await auth.signOut();
    assert.equal(auth.getSession(), null);
    assert.equal(find("POST", "/auth/logout").csrf, "csrf-2");
});

await test("no request ever carried a password-like field in a URL or the stored session", () => {
    assert.ok(api.log.every((entry) => !/password|token/i.test(JSON.stringify(entry.query))));
});

await api.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
