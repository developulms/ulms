import test from "node:test";
import assert from "node:assert/strict";
import {
  isOfferingStudentAccountLinkList,
  isStudentIdentityLinkMutation
} from "./student-identity-link-contract.mjs";

const offeringId = "offering-2026-a";
const studentId = "11111111-1111-4111-8111-111111111111";
const subjectId = "student-account-2026-a";
const linkedAt = "2026-12-12T10:00:00.000Z";
const page = {
  courseOfferingId: offeringId,
  limit: 200,
  items: [
    { enrollmentId: "enrollment-1", studentResourceId: studentId, subjectId, status: "ACTIVE", linkedAt },
    { enrollmentId: "enrollment-2", studentResourceId: "22222222-2222-4222-8222-222222222222", subjectId: null, status: "UNLINKED" },
    { enrollmentId: "enrollment-3", studentResourceId: null, subjectId: null, status: "STUDENT_RECORD_MISSING" }
  ]
};

test("offering account-link projection validates active, unlinked and missing student records", () => {
  assert.equal(isOfferingStudentAccountLinkList(page, offeringId), true);
  assert.equal(isOfferingStudentAccountLinkList(page, "other-offering"), false);
});

test("offering account-link projection rejects duplicate records and over-disclosure", () => {
  assert.equal(isOfferingStudentAccountLinkList({
    ...page, items: [...page.items, { ...page.items[0], enrollmentId: "enrollment-4" }]
  }, offeringId), false);
  assert.equal(isOfferingStudentAccountLinkList({
    ...page, items: [{ ...page.items[0], email: "private@example.test" }]
  }, offeringId), false);
  assert.equal(isOfferingStudentAccountLinkList({
    ...page, items: [{ ...page.items[0], status: "UNLINKED", subjectId }]
  }, offeringId), false);
});

test("identity link mutation responses are bound to the exact student and account", () => {
  assert.equal(isStudentIdentityLinkMutation({
    studentResourceId: studentId, subjectId, status: "ACTIVE", linkedAt
  }, studentId, subjectId, "ACTIVE"), true);
  assert.equal(isStudentIdentityLinkMutation({
    studentResourceId: studentId, subjectId: "another-account", status: "ACTIVE", linkedAt
  }, studentId, subjectId, "ACTIVE"), false);
  assert.equal(isStudentIdentityLinkMutation({
    studentResourceId: studentId, subjectId, status: "REVOKED",
    revokedAt: linkedAt, revokedBy: "registrar-1"
  }, studentId, subjectId, "REVOKED"), true);
});
