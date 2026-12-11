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
