import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./StudentRecordsWorkspace.tsx", import.meta.url), "utf8");

test("student records is mounted as a dedicated authenticated tenant workspace before the generic fallback", () => {
  assert.match(app, /import StudentRecordsWorkspace from "\.\/StudentRecordsWorkspace";/);
  const route = app.indexOf('view==="students"?');
  const fallback = app.lastIndexOf("<DomainWorkspace");
  assert.ok(route >= 0, "students must have an explicit route");
  assert.ok(fallback > route, "student records must resolve before the generic workspace fallback");
  const mount = app.slice(route, route + 350);
  assert.match(mount, /<Heading view=\{view\}\/><StudentRecordsWorkspace key=\{activeTenant\|\|"no-active-tenant"\} request=\{request\}\/>/);
});

test("student records workspace requires an active tenant and a bounded resource identifier", () => {
  assert.match(workspace, /getActiveTenantId\(\)/);
  assert.match(workspace, /Select an active institution/);
  assert.match(workspace, /A-Za-z0-9\]\[A-Za-z0-9\.\_:\-\]\{0,127\}/);
  assert.match(workspace, /validateStudentProfileRecord\(value, \{ tenantId, studentId: id \}\)/);
});

test("student profile mutation uses server authorization, optimistic concurrency and idempotency", () => {
  assert.match(workspace, /method: "PUT"/);
  assert.match(workspace, /expectedVersion: profile\.version/);
  assert.match(workspace, /requestId: crypto\.randomUUID\(\)/);
  assert.doesNotMatch(workspace, /tenantId:\s*tenantId/);
  assert.match(workspace, /active institution changed/i);
});

test("student records presents accessible loading, error and success feedback without demo records", () => {
  assert.match(workspace, /role="alert"/);
  assert.match(workspace, /role="status"/);
  assert.match(workspace, /Loading…/);
  assert.match(workspace, /Student profile updated/);
  assert.doesNotMatch(workspace, /demo student|sample student/i);
});
