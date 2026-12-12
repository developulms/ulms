import test from "node:test";
import assert from "node:assert/strict";
import { isCourseResults } from "./gradebook-results-contract.mjs";

const valid = {
  courseOfferingId: "offering-1",
  assessmentCount: 1,
  assessmentIds: ["assessment-1"],
  gradingScheme: null,
  items: [
    { enrollmentId: "enrollment-1", weightedPercentage: 72.5 },
    { enrollmentId: "enrollment-2", weightedPercentage: 100 }
  ],
  limit: 200
};

test("accepts bounded weighted results with only privacy-minimized enrollment identifiers", () => {
  assert.equal(isCourseResults(valid, "offering-1"), true);
});

test("accepts results mapped to the explicitly active institutional grading scheme", () => {
  const mapped = {
    ...valid,
    gradingScheme: { gradingSchemeId: "scheme-1", version: 2, name: "Institutional scale" },
    items: valid.items.map((item, index) => ({ ...item, grade: index === 0 ? "B" : "A", gradePoint: index === 0 ? 3 : 4 }))
  };
  assert.equal(isCourseResults(mapped, "offering-1"), true);
  assert.equal(isCourseResults({ ...mapped, items: [{ ...mapped.items[0], gradePoint: undefined }, mapped.items[1]] }, "offering-1"), false);
});

test("rejects cross-offering, malformed, duplicate, over-limit and over-disclosing results", () => {
  assert.equal(isCourseResults(valid, "offering-2"), false);
  assert.equal(isCourseResults({ ...valid, items: [{ ...valid.items[0] }, { ...valid.items[0] }] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, items: [{ ...valid.items[0], weightedPercentage: 101 }] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, items: [{ ...valid.items[0], studentName: "Not permitted" }] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, assessmentIds: ["assessment-1", "assessment-1"] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, gradingScheme: { grade: "A" } }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, limit: 500 }, "offering-1"), false);
});
