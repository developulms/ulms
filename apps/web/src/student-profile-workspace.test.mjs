import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./StudentProfileWorkspace.tsx", import.meta.url), "utf8");

test("student profile workspace reads only the authenticated student's active-tenant profile", () => {
  assert.match(source, /getActiveTenantId\(\)/);
  assert.match(source, /request<unknown>\("\/people\/students\/me\/profile"\)/);
  assert.match(source, /validateStudentProfileRecord\(value, \{ tenantId: expectedTenantId \}\)/);
  assert.match(source, /active institution changed/i);
});

test("student profile responses use the shared tenant-bound contract", () => {
  assert.match(source, /student-profile-contract\.mjs/);
  assert.match(source, /validateStudentProfileRecord/);
});

test("student profile updates use optimistic versioning and an idempotency request ID", () => {
  assert.match(source, /requestId:\s*crypto\.randomUUID\(\)/);
  assert.match(source, /expectedVersion:\s*profile\.version/);
  assert.match(source, /method:\s*"PUT"/);
  assert.doesNotMatch(source, /tenantId:\s*expectedTenantId/);
});

test("workspace handles unavailable access and stale profile responses without exposing data", () => {
  assert.match(source, /role="alert"/);
  assert.match(source, /role="status"/);
  assert.match(source, /reload before saving/i);
  assert.match(source, /setProfile\(null\)/);
});
