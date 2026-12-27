import test from "node:test";
import assert from "node:assert/strict";
import { isGradeScoreHistoryList } from "./gradebook-score-history-contract.mjs";

const offeringId = "offering-1";
const assessmentId = "assessment-1";
const enrollmentId = "enrollment-1";
const entry = (overrides = {}) => ({
  _id: "history-1",
  courseOfferingId: offeringId,
  assessmentId,
  enrollmentId,
  scoreEntryId: "entry-1",
  revision: 1,
  previousScore: null,
  score: 75,
  actorSubjectId: "lecturer-1",
  occurredAt: "2026-12-27T10:00:00.000Z",
  ...overrides
});

test("accepts bounded tenant-scoped score history records with nullable first previous score", () => {
  assert.equal(isGradeScoreHistoryList({ items: [entry()], limit: 100 }, offeringId, assessmentId, enrollmentId), true);
  assert.equal(isGradeScoreHistoryList({ items: [], limit: 100 }, offeringId, assessmentId, enrollmentId), true);
});

test("rejects foreign, malformed, duplicate-revision and unbounded score history", () => {
  assert.equal(isGradeScoreHistoryList({ items: [entry({ courseOfferingId: "other" })], limit: 100 }, offeringId, assessmentId, enrollmentId), false);
  assert.equal(isGradeScoreHistoryList({ items: [entry({ revision: 0 })], limit: 100 }, offeringId, assessmentId, enrollmentId), false);
  assert.equal(isGradeScoreHistoryList({ items: [entry(), entry({ _id: "history-2" })], limit: 100 }, offeringId, assessmentId, enrollmentId), false);
  assert.equal(isGradeScoreHistoryList({ items: [entry({ actorSubjectId: "" })], limit: 100 }, offeringId, assessmentId, enrollmentId), false);
  assert.equal(isGradeScoreHistoryList({ items: [entry({ occurredAt: "not-a-date" })], limit: 100 }, offeringId, assessmentId, enrollmentId), false);
  assert.equal(isGradeScoreHistoryList({ items: [entry({ score: Infinity })], limit: 100 }, offeringId, assessmentId, enrollmentId), false);
  assert.equal(isGradeScoreHistoryList({ items: [entry({ unexpected: true })], limit: 100 }, offeringId, assessmentId, enrollmentId), false);
  assert.equal(isGradeScoreHistoryList({ items: Array.from({ length: 101 }, (_, index) => entry({ _id: "h-" + index, revision: index + 1 })), limit: 100 }, offeringId, assessmentId, enrollmentId), false);
  assert.equal(isGradeScoreHistoryList({ items: [], limit: 101 }, offeringId, assessmentId, enrollmentId), false);
});
