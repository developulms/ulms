const test = require("node:test");
const assert = require("node:assert/strict");
const { before } = require("node:test");
let createStudentProfilePolicy;
before(async () => {
  ({ createStudentProfilePolicy } = await import("../src/people/student-profile-policy.mjs"));
});

const valid = {
  studentRecordId: "student-1042", institutionalId: "UNI-2026-1042",
  givenName: "Amina", familyName: "Okafor", preferredName: "Mina",
  status: "active", effectiveAt: "2026-12-20T10:00:00Z", revision: 1
};

test("creates a normalized immutable minimum student profile", () => {
  const profile = createStudentProfilePolicy(valid);
  assert.equal(profile.schemaVersion, 1);
  assert.equal(profile.preferredName, "Mina");
  assert.equal(Object.isFrozen(profile), true);
  assert.equal(profile.tenantId, undefined);
});

test("rejects tenant and authentication/authorization ownership fields", () => {
  for (const key of ["tenantId", "userId", "subjectId", "roles", "permissions", "password", "accessToken"]) {
    assert.throws(() => createStudentProfilePolicy({ ...valid, [key]: "attacker-value" }), TypeError);
  }
});

test("rejects unknown fields and malformed identifiers", () => {
  assert.throws(() => createStudentProfilePolicy({ ...valid, dateOfBirth: "2000-01-01" }), TypeError);
  assert.throws(() => createStudentProfilePolicy({ ...valid, institutionalId: "../other-tenant" }), TypeError);
  assert.throws(() => createStudentProfilePolicy({ ...valid, studentRecordId: "" }), TypeError);
});

test("validates names, lifecycle, UTC timestamps and optimistic revision", () => {
  assert.throws(() => createStudentProfilePolicy({ ...valid, givenName: "  " }), TypeError);
  assert.throws(() => createStudentProfilePolicy({ ...valid, familyName: "x".repeat(121) }), TypeError);
  assert.throws(() => createStudentProfilePolicy({ ...valid, status: "deleted" }), TypeError);
  assert.throws(() => createStudentProfilePolicy({ ...valid, effectiveAt: "not-a-date" }), TypeError);
  assert.throws(() => createStudentProfilePolicy({ ...valid, revision: 0 }), TypeError);
});

test("rejects arrays, class instances and null payloads", () => {
  class Payload { constructor() { Object.assign(this, valid); } }
  assert.throws(() => createStudentProfilePolicy(null), TypeError);
  assert.throws(() => createStudentProfilePolicy([]), TypeError);
  assert.throws(() => createStudentProfilePolicy(new Payload()), TypeError);
});
