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
  assert.match(workspace, /assistant execution pending/);
  assert.match(workspace, /does not simulate an AI response/);
  assert.match(workspace, /Assistant response generation is not enabled yet/);
});
