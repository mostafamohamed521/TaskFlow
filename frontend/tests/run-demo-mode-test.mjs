/* Demo mode (useApi:false) must keep working with no server: the facades fall back to js/services/mock. */
import assert from "node:assert/strict";
import "./shims.mjs";

globalThis.TASKFLOW_CONFIG = { useApi: false };
globalThis.fetch = () => { throw new Error("demo mode must not call the network"); };

const root = new URL("../js/", import.meta.url);
const auth = await import(new URL("services/auth-service.js", root).href);
const ws = await import(new URL("services/workspace-service.js", root).href);
const inv = await import(new URL("services/invitation-service.js", root).href);

const session = await auth.signIn({ email: "freelancer@demo.example", password: "anything", remember: false });
assert.equal(session.workspace, "Mona Adel Design");
assert.equal(session.demo, true);
await assert.rejects(() => auth.signIn({ email: "x@y.z", password: "wrong" }), /Invalid email or password/);
assert.equal((await ws.createWorkspace({ name: "W", type: "team" })).id, "demo-workspace-001");
assert.equal((await inv.getInvitation("team", "expired")).state, "expired");
await auth.signOut();
assert.equal(auth.getSession(), null);
console.log("demo mode ok (no network used)");
