import test from "node:test";
import assert from "node:assert/strict";
import { isAssessmentList } from "./gradebook-contract.mjs";

const offering = "offering-1";
const assessment = {
  _id: "assessment-1", courseOfferingId: offering, name: "Final examination",
  maxScore: 100, weightPercentage: 100, status: "draft",
  createdAt: "2026-12-01T10:00:00.000Z", updatedAt: "2026-12-01T10:00:00.000Z"
};
test("accepts a valid tenant offering assessment list", () => {
  assert.equal(isAssessmentList({ items: [assessment], limit: 100 }, offering), true);
  assert.equal(isAssessmentList({ items: [], limit: 100 }, offering), true);
});
test("rejects malformed envelopes, oversized pages and invalid limits", () => {
  for (const page of [null, [], {}, { items: [assessment], limit: 101 }, { items: [assessment], limit: 0 }]) {
    assert.equal(isAssessmentList(page, offering), false);
  }
});
test("rejects duplicate IDs and assessments belonging to another offering", () => {
  assert.equal(isAssessmentList({ items: [assessment, assessment], limit: 100 }, offering), false);
  assert.equal(isAssessmentList({ items: [{ ...assessment, courseOfferingId: "other-offering" }], limit: 100 }, offering), false);
});
test("rejects invalid assessment values and lifecycle states", () => {
  for (const patch of [
    { maxScore: 0 }, { weightPercentage: 101 }, { status: "unknown" },
    { createdAt: "not-a-date" }, { name: " " }, { description: "x".repeat(2001) },
    { dueAt: "not-a-date" }
  ]) {
    assert.equal(isAssessmentList({ items: [{ ...assessment, ...patch }], limit: 100 }, offering), false);
  }
});

import { isCourseOfferingList } from "./gradebook-contract.mjs";

test("accepts a bounded active offering list with safe labels", () => {
  assert.equal(isCourseOfferingList({
    items: [{ courseOfferingId: "offering-1", code: "CS101", title: "Foundations" }],
    limit: 100
  }), true);
  assert.equal(isCourseOfferingList({ items: [], limit: 100 }), true);
});

test("rejects malformed, duplicate or unsafe offering projections", () => {
  for (const page of [
    null, {}, { items: [], limit: 101 }, { items: [{}], limit: 100 },
    { items: [{ courseOfferingId: "x" }, { courseOfferingId: "x" }], limit: 100 },
    { items: [{ courseOfferingId: "x", title: " " }], limit: 100 },
    { items: [{ courseOfferingId: "x", code: "x".repeat(65) }], limit: 100 }
  ]) assert.equal(isCourseOfferingList(page), false);
});

import { isEnrollmentRoster } from "./gradebook-contract.mjs";

test("accepts bounded privacy-minimized enrollment roster identifiers", () => {
  assert.equal(isEnrollmentRoster({ items: [{ enrollmentId: "enrollment-1" }], limit: 200 }), true);
  assert.equal(isEnrollmentRoster({ items: [], limit: 200 }), true);
});

test("rejects roster responses that expose identity metadata or malformed/duplicate identifiers", () => {
  for (const page of [
    null, {}, { items: [], limit: 201 },
    { items: [{ enrollmentId: "enrollment-1", displayName: "Student Name" }], limit: 200 },
    { items: [{ enrollmentId: " " }], limit: 200 },
    { items: [{ enrollmentId: "enrollment-1" }, { enrollmentId: "enrollment-1" }], limit: 200 },
    { items: Array.from({ length: 201 }, (_, index) => ({ enrollmentId: "e-" + index })), limit: 200 }
  ]) assert.equal(isEnrollmentRoster(page), false);
});

import { isStudentIdentityProjection } from "./gradebook-contract.mjs";

test("accepts minimal identities only for the exact authorized enrollment roster", () => {
  const ids = ["enrollment-1", "enrollment-2"];
  assert.equal(isStudentIdentityProjection({
    items: [
      { enrollmentId: "enrollment-1", student: { displayName: "Ada Learner", studentNumber: "ST-001" } },
      { enrollmentId: "enrollment-2", student: null }
    ],
    limit: 200
  }, ids), true);
});

test("rejects identity projections with extra personal fields, cross-roster IDs or incomplete rows", () => {
  const ids = ["enrollment-1"];
  for (const page of [
    { items: [{ enrollmentId: "other-enrollment", student: { displayName: "Name" } }], limit: 200 },
    { items: [{ enrollmentId: "enrollment-1", student: { displayName: "Name", email: "private@example.test" } }], limit: 200 },
    { items: [{ enrollmentId: "enrollment-1", student: { displayName: " " } }], limit: 200 },
    { items: [{ enrollmentId: "enrollment-1", student: { displayName: "Name", governmentId: "x" } }], limit: 200 },
    { items: [{ enrollmentId: "enrollment-1", student: null }, { enrollmentId: "enrollment-1", student: null }], limit: 200 },
    { items: [], limit: 200 }
  ]) assert.equal(isStudentIdentityProjection(page, ids), false);
});
