import test from "node:test";
import assert from "node:assert/strict";
import { isAssessmentList, isModerationHistoryList, isAssessmentOpenResult, isAssessmentMutationResult } from "./gradebook-contract.mjs";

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

import { isEnrollmentIdentityProjection } from "./gradebook-contract.mjs";

test("accepts explicit minimal identity projections and unlinked enrollments", () => {
  assert.equal(isEnrollmentIdentityProjection({
    items: [
      { enrollmentId: "enroll-1", student: { studentResourceId: "student-1", displayName: "Ada Learner" } },
      { enrollmentId: "enroll-2", student: null }
    ],
    limit: 200
  }), true);
});

test("rejects malformed, duplicate, oversized or over-disclosing identity projections", () => {
  for (const page of [
    null, {}, { items: [], limit: 201 },
    { items: [{ enrollmentId: "enroll-1", student: { studentResourceId: "student-1", displayName: "Ada", email: "private@example.test" } }], limit: 200 },
    { items: [{ enrollmentId: "enroll-1", student: { studentResourceId: " ", displayName: "Ada" } }], limit: 200 },
    { items: [{ enrollmentId: "enroll-1", student: { studentResourceId: "student-1", displayName: " " } }], limit: 200 },
    { items: [{ enrollmentId: "enroll-1", student: null }, { enrollmentId: "enroll-1", student: null }], limit: 200 },
    { items: Array.from({ length: 201 }, (_, index) => ({ enrollmentId: "e-" + index, student: null })), limit: 200 }
  ]) assert.equal(isEnrollmentIdentityProjection(page), false);
});

import { isAssessmentEntryList, isSavedScoreEntry } from "./gradebook-contract.mjs";

test("accepts bounded score registers with empty and draft enrollment entries", () => {
  assert.equal(isAssessmentEntryList({
    courseOfferingId: "offering-1", assessmentId: "assessment-1", maxScore: 100, limit: 200,
    items: [
      { enrollmentId: "enroll-1", score: null, revision: 0, status: "empty" },
      { enrollmentId: "enroll-2", score: 85.5, revision: 2, status: "draft", updatedAt: "2026-12-12T10:00:00.000Z" }
    ]
  }, "offering-1", "assessment-1"), true);
});

test("rejects malformed, duplicate, over-limit, mismatched and out-of-range score registers", () => {
  for (const page of [
    null, {}, { courseOfferingId: "offering-1", assessmentId: "other", maxScore: 100, limit: 200, items: [] },
    { courseOfferingId: "another-offering", assessmentId: "assessment-1", maxScore: 100, limit: 200, items: [] },
    { courseOfferingId: "offering-1", assessmentId: "assessment-1", maxScore: 0, limit: 200, items: [] },
    { courseOfferingId: "offering-1", assessmentId: "assessment-1", maxScore: 100, limit: 201, items: [] },
    { courseOfferingId: "offering-1", assessmentId: "assessment-1", maxScore: 100, limit: 200, items: [{ enrollmentId: "e-1", score: null, revision: 1, status: "empty" }] },
    { courseOfferingId: "offering-1", assessmentId: "assessment-1", maxScore: 100, limit: 200, items: [{ enrollmentId: "e-1", score: 101, revision: 1, status: "draft", updatedAt: "2026-12-12T10:00:00.000Z" }] },
    { courseOfferingId: "offering-1", assessmentId: "assessment-1", maxScore: 100, limit: 200, items: [{ enrollmentId: "e-1", score: 10, revision: 0, status: "draft", updatedAt: "2026-12-12T10:00:00.000Z" }] },
    { courseOfferingId: "offering-1", assessmentId: "assessment-1", maxScore: 100, limit: 200, items: [{ enrollmentId: "e-1", score: 10, revision: 1, status: "draft", updatedAt: "invalid" }] },
    { courseOfferingId: "offering-1", assessmentId: "assessment-1", maxScore: 100, limit: 200, items: [{ enrollmentId: "e-1", score: null, revision: 0, status: "empty" }, { enrollmentId: "e-1", score: null, revision: 0, status: "empty" }] }
  ]) assert.equal(isAssessmentEntryList(page, "offering-1", "assessment-1"), false);
});

test("accepts only a saved score entry bound to the requested offering, assessment and enrollment", () => {
  const entry = {
    entryId: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1",
    enrollmentId: "enroll-1", score: 90, status: "draft", revision: 1,
    updatedAt: "2026-12-12T10:00:00.000Z"
  };
  assert.equal(isSavedScoreEntry(entry, "offering-1", "assessment-1", "enroll-1", 100), true);
  assert.equal(isSavedScoreEntry({ ...entry, enrollmentId: "other" }, "offering-1", "assessment-1", "enroll-1", 100), false);
  assert.equal(isSavedScoreEntry({ ...entry, studentName: "Unapproved identity" }, "offering-1", "assessment-1", "enroll-1", 100), false);
  assert.equal(isSavedScoreEntry({ ...entry, score: 101 }, "offering-1", "assessment-1", "enroll-1", 100), false);
});


test("accepts tenant-safe immutable moderation history including return and reopen events", () => {
  const page = {
    limit: 100,
    items: [
      {
        _id: "history-1", courseOfferingId: offering, assessmentId: "assessment-1",
        decision: "returned", fromStatus: "submitted", toStatus: "rejected",
        actorSubjectId: "reviewer-1", submittedBy: "lecturer-1",
        note: "Please attach the missing evidence.", createdAt: "2026-12-12T10:00:00.000Z"
      },
      {
        _id: "history-2", courseOfferingId: offering, assessmentId: "assessment-1",
        decision: "reopened", fromStatus: "rejected", toStatus: "open",
        actorSubjectId: "lecturer-1", submittedBy: "lecturer-1",
        note: "The requested evidence is now attached.", createdAt: "2026-12-12T11:00:00.000Z"
      }
    ]
  };
  assert.equal(isModerationHistoryList(page, offering, "assessment-1"), true);
  assert.equal(isModerationHistoryList({ ...page, items: [{ ...page.items[0], tenantId: "tenant-a" }] }, offering, "assessment-1"), false);
  assert.equal(isModerationHistoryList(page, "other-offering", "assessment-1"), false);
  assert.equal(isModerationHistoryList({ ...page, items: [{ ...page.items[0], createdAt: "invalid" }] }, offering, "assessment-1"), false);
});

test("assessment open response is bound to the exact assessment and requested lifecycle state", () => {
  const valid = { assessmentId: "assessment-1", status: "open" };
  assert.equal(isAssessmentOpenResult(valid, "assessment-1"), true);
  assert.equal(isAssessmentOpenResult(valid, "assessment-2"), false);
  assert.equal(isAssessmentOpenResult({ ...valid, status: "draft" }, "assessment-1"), false);
  assert.equal(isAssessmentOpenResult({ ...valid, courseOfferingId: offering }, "assessment-1"), false);
  assert.equal(isAssessmentOpenResult(null, "assessment-1"), false);
  assert.equal(isAssessmentOpenResult([], "assessment-1"), false);
});


test("assessment creation response confirms the exact offering, draft state and submitted payload", () => {
  const payload = { name: "Final examination", maxScore: 100, weightPercentage: 100 };
  assert.equal(isAssessmentMutationResult({ ...assessment }, offering, payload), true);
  assert.equal(isAssessmentMutationResult({ ...assessment, courseOfferingId: "other-offering" }, offering, payload), false);
  assert.equal(isAssessmentMutationResult({ ...assessment, status: "open" }, offering, payload), false);
  assert.equal(isAssessmentMutationResult({ ...assessment, name: "Different assessment" }, offering, payload), false);
  assert.equal(isAssessmentMutationResult({ ...assessment, maxScore: 0 }, offering, payload), false);
  assert.equal(isAssessmentMutationResult(null, offering, payload), false);
});

import { isGradebookScoreHistoryList } from "./gradebook-contract.mjs";
const scoreHistoryItem = { _id: "history-1", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-1", scoreEntryId: "entry-1", revision: 1, previousScore: null, score: 70, actorSubjectId: "lecturer-1", occurredAt: "2026-12-01T10:00:00.000Z" };
test("accepts bounded score history with strictly increasing revisions", () => {
  const page = { limit: 100, items: [scoreHistoryItem, { ...scoreHistoryItem, _id: "history-2", revision: 2, previousScore: 70, score: 85 }] };
  assert.equal(isGradebookScoreHistoryList(page, "offering-1", "assessment-1", "enroll-1"), true);
  assert.equal(isGradebookScoreHistoryList(page, "other-offering", "assessment-1", "enroll-1"), false);
});
test("rejects malformed, unordered, duplicate and over-disclosing score history", () => {
  for (const page of [null, {}, { limit: 101, items: [] }, { limit: 100, items: [{ ...scoreHistoryItem, revision: 0 }] },
    { limit: 100, items: [{ ...scoreHistoryItem, occurredAt: "not-a-date" }] },
    { limit: 100, items: [{ ...scoreHistoryItem, tenantId: "tenant-a" }] },
    { limit: 100, items: [scoreHistoryItem, { ...scoreHistoryItem, _id: "history-2" }] },
    { limit: 100, items: Array.from({ length: 101 }, (_, index) => ({ ...scoreHistoryItem, _id: "h-" + index, revision: index + 1 })) }
  ]) assert.equal(isGradebookScoreHistoryList(page, "offering-1", "assessment-1", "enroll-1"), false);
});

import { isScoreHistoryList } from "./gradebook-contract.mjs";

test("score history contract requires exact resource identifiers and increasing immutable revisions", () => {
  const page = { limit: 100, items: [
    { _id: "h1", courseOfferingId: offering, assessmentId: "assessment-1", enrollmentId: "enroll-1", scoreEntryId: "entry-1", revision: 1, previousScore: null, score: 70, actorSubjectId: "lecturer-1", occurredAt: "2026-12-20T10:00:00.000Z" },
    { _id: "h2", courseOfferingId: offering, assessmentId: "assessment-1", enrollmentId: "enroll-1", scoreEntryId: "entry-1", revision: 2, previousScore: 70, score: 82, actorSubjectId: "lecturer-2", occurredAt: "2026-12-20T11:00:00.000Z" }
  ] };
  assert.equal(isScoreHistoryList(page, offering, "assessment-1", "enroll-1"), true);
  assert.equal(isScoreHistoryList({ ...page, items: [{ ...page.items[0], tenantId: "tenant-a" }] }, offering, "assessment-1", "enroll-1"), false);
  assert.equal(isScoreHistoryList({ ...page, items: [{ ...page.items[0], revision: 0 }] }, offering, "assessment-1", "enroll-1"), false);
  assert.equal(isScoreHistoryList({ ...page, items: [{ ...page.items[0], enrollmentId: "other-enrollment" }] }, offering, "assessment-1", "enroll-1"), false);
  assert.equal(isScoreHistoryList({ ...page, items: [{ ...page.items[0], actorSubjectId: "" }] }, offering, "assessment-1", "enroll-1"), false);
});
