import test from "node:test";
import assert from "node:assert/strict";
import { validateStudentProfileCommand, validateStudentProfileRecord } from "./student-profile-contract.mjs";
const context = { tenantId: "tenant-a", actorId: "registrar-1" };
const input = { studentId: "student-1", legalGivenName: "Ada", legalFamilyName: "Lovelace", preferredName: "Ada", email: "ADA@example.edu", phone: "+31 10 123 4567", dateOfBirth: "2000-02-29", requestId: "profile-write-001", expectedVersion: 2 };

test("normalizes profile contact fields and binds trusted actor and tenant context", () => {
 const result = validateStudentProfileCommand(input, context);
 assert.equal(result.tenantId, "tenant-a"); assert.equal(result.actorId, "registrar-1");
 assert.equal(result.email, "ada@example.edu"); assert.equal(result.expectedVersion, 2);
});
test("rejects malformed email, phone, dates and version values", () => {
 assert.throws(() => validateStudentProfileCommand({ ...input, email: "bad" }, context), /email/);
 assert.throws(() => validateStudentProfileCommand({ ...input, phone: "call me" }, context), /phone/);
 assert.throws(() => validateStudentProfileCommand({ ...input, dateOfBirth: "2001-02-29" }, context), /valid calendar date/);
 assert.throws(() => validateStudentProfileCommand({ ...input, expectedVersion: -1 }, context), /expectedVersion/);
});
test("requires explicit request and student identity", () => {
 assert.throws(() => validateStudentProfileCommand({ ...input, studentId: "" }, context), /studentId/);
 assert.throws(() => validateStudentProfileCommand({ ...input, requestId: "" }, context), /requestId/);
});
test("validates response tenant and student identity before display", () => {
 const record = { id: "profile-1", tenantId: "tenant-a", studentId: "student-1", version: 3, status: "ACTIVE", legalGivenName: "Ada", legalFamilyName: "Lovelace", preferredName: null, email: null, phone: null, dateOfBirth: null, updatedAt: "2026-12-20T10:00:00.000Z" };
 assert.equal(validateStudentProfileRecord(record, { tenantId: "tenant-a", studentId: "student-1" }).status, "ACTIVE");
 assert.throws(() => validateStudentProfileRecord(record, { tenantId: "tenant-b" }), /different tenant/);
 assert.throws(() => validateStudentProfileRecord(record, { studentId: "student-2" }), /requested student/);
});
test("rejects unsupported lifecycle states and invalid versions", () => {
 const record = { id: "p", tenantId: "tenant-a", studentId: "student-1", version: 1, status: "ACTIVE", legalGivenName: "Ada", legalFamilyName: "Lovelace", updatedAt: "2026-12-20T10:00:00.000Z" };
 assert.throws(() => validateStudentProfileRecord({ ...record, status: "DELETED" }), /status/);
 assert.throws(() => validateStudentProfileRecord({ ...record, version: 0 }), /version/);
});

test("uses bounded deterministic email validation consistent with the API", () => {
 const valid = "ada.lovelace+ulms@example.edu";
 assert.equal(validateStudentProfileCommand({ ...input, email: valid }, context).email, valid);
 for (const email of ["@example.edu", "ada@@example.edu", "ada@example", "ada@.example.edu", "ada@example..edu", "ada@-example.edu", "ada@example-.edu", "ada@exa_mple.edu", "ada @example.edu", ".ada@example.edu", "ada.@example.edu", "ada..lovelace@example.edu", "ada(comment)@example.edu", "a".repeat(65) + "@example.edu", "a".repeat(245) + "@example.edu"]) {
  assert.throws(() => validateStudentProfileCommand({ ...input, email }, context), /email/);
 }
 const adversarial = "!@!." + "!.".repeat(100) + "!";
 assert.throws(() => validateStudentProfileCommand({ ...input, email: adversarial }, context), /email/);
});
test("response validation rejects malformed and oversized email addresses", () => {
 const record = { id: "p", tenantId: "tenant-a", studentId: "student-1", version: 1, status: "ACTIVE", legalGivenName: "Ada", legalFamilyName: "Lovelace", updatedAt: "2026-12-20T10:00:00.000Z" };
 for (const email of ["bad", "ada@@example.edu", "a".repeat(245) + "@example.edu"]) {
  assert.throws(() => validateStudentProfileRecord({ ...record, email }), /email/);
 }
 assert.throws(() => validateStudentProfileRecord({ ...record, phone: "call me" }), /phone/);
});

test("response validation accepts phone values supported by the command contract", () => {
 const record = { id: "p", tenantId: "tenant-a", studentId: "student-1", version: 1, status: "ACTIVE", legalGivenName: "Ada", legalFamilyName: "Lovelace", updatedAt: "2026-12-20T10:00:00.000Z" };
 for (const phone of ["+31 10 123 4567", "+1 (514) 555-0100", "0044-20-1234-5678"]) {
  assert.equal(validateStudentProfileRecord({ ...record, phone }).phone, phone);
 }
 for (const phone of ["call me", "123/456", "abc12345"]) {
  assert.throws(() => validateStudentProfileRecord({ ...record, phone }), /phone/);
 }
});
