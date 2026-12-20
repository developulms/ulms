import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("student profile workspace is mounted on the Students navigation route", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /import StudentProfileWorkspace from "\.\/StudentProfileWorkspace"/);
  assert.match(app, /view==="students"\?<><Heading view=\{view\}\/><StudentProfileWorkspace/);
});

test("profile workspace binds reads and writes to the selected student resource ID", async () => {
  const workspace = await readFile(new URL("./StudentProfileWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /\/people\/students\/".*encodeURIComponent\(id\).*\/profile/);
  assert.match(workspace, /validateStudentProfileRecord\(raw, \{ tenantId: getActiveTenantId\(\) \?\? undefined, studentId: id \}\)/);
  assert.match(workspace, /expectedVersion: profile\?\.version \?\? 0/);
  assert.match(workspace, /requestId: crypto\.randomUUID\(\)/);
});

test("profile workspace keeps personal data editable only through the authorized API and reports stale writes", async () => {
  const workspace = await readFile(new URL("./StudentProfileWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /method: "POST"/);
  assert.match(workspace, /reload before retrying to resolve any version conflict/);
  assert.match(workspace, /Profile could not be loaded/);
  assert.match(workspace, /aria-live="polite"/);
});
