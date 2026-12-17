import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./ChatAgentWorkspace.tsx", import.meta.url), "utf8");

test("Chat Agent workspace is mounted on the governed agents route with tenant-bound state", () => {
  assert.match(app, /import ChatAgentWorkspace from "\.\/ChatAgentWorkspace"/);
  assert.match(app, /view==="agents"\?<><Heading view=\{view\}\/><ChatAgentWorkspace key=\{activeTenant\|\|"no-active-tenant"\} request=\{request\}\/>/);
});

test("Chat Agent workspace uses authenticated conversation APIs and validates returned data", () => {
  assert.match(workspace, /"\/agent\/conversations\?limit=50"/);
  assert.match(workspace, /"\/agent\/conversations"\s*,\s*\{\s*method:\s*"POST"/);
  assert.match(workspace, /"\/agent\/conversations\/"\s*\+\s*encodeURIComponent\(activeId\)\s*\+\s*"\/messages"/);
  assert.match(workspace, /isConversationList\(result\)/);
  assert.match(workspace, /isMessage\(result\)/);
  assert.match(workspace, /maxLength=\{16000\}/);
});

test("Chat Agent does not fabricate assistant output while provider execution is unavailable", () => {
  assert.match(workspace, /agent execution depends on provider and worker configuration/);
  assert.match(workspace, /does not simulate an AI response/);
  assert.match(workspace, /Waiting for the configured agent worker to process it/);
});

test("Chat Agent ignores stale message loads after conversation changes or polling cleanup", () => {
  assert.match(workspace, /Promise<Message\[\]>/);
  assert.match(workspace, /if \(current\) setMessages\(result\)/);
  assert.match(workspace, /return \(\) => \{ current = false; window\.clearInterval\(timer\); \}/);
  assert.match(workspace, /setMessages\(\[\]\);\s*void loadMessages\(activeId\)\.then/);
});


test("Chat Agent offers cancellation only for pending or processing user messages", () => {
  assert.match(workspace, /"cancelled"\]/);
  assert.match(workspace, /\/messages\/" \+ encodeURIComponent\(message\.id\) \+ "\/cancel"/);
  assert.match(workspace, /Cancel execution/);
  assert.match(workspace, /result\.status === "cancelled"/);
  assert.match(workspace, /Cancellation is cooperative/);
});

test("Chat Agent exposes a separately permission-gated human approval review panel", () => {
  assert.match(workspace, /"\/agent\/approvals\?limit=50"/);
  assert.match(workspace, /"\/agent\/approvals\/"\s*\+\s*encodeURIComponent\(approval\.id\)\s*\+\s*"\/decision"/);
  assert.match(workspace, /window\.confirm\(confirmation\)/);
  assert.match(workspace, /MFA required/);
  assert.match(workspace, /this decision does not itself execute the action/);
  assert.match(workspace, /isApprovalList\(result\)/);
});


test("Chat Agent exposes explicit save, review and delete controls for private expiring memory", () => {
  assert.match(workspace, /"\/agent\/memories"/);
  assert.match(workspace, /"\/agent\/memories\/"\s*\+\s*encodeURIComponent\(memory\.id\)/);
  assert.match(workspace, /What should the agent remember\?/);
  assert.match(workspace, /Only memories you explicitly save are used/);
  assert.match(workspace, /expires after 90 days/);
  assert.match(workspace, /Do not save passwords, access tokens, contact details/);
  assert.match(workspace, /isMemoryList\(result\)/);
});
