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
const mapped = {
  ...valid,
  gradingScheme: {
    gradingSchemeId: "scheme-1", version: 2, name: "Institutional scale",
    bands: [
      { grade: "F", minimumPercentage: 0, gradePoint: 0 },
      { grade: "B", minimumPercentage: 60, gradePoint: 3 },
      { grade: "A", minimumPercentage: 80, gradePoint: 4 }
    ]
  },
  items: [
    { enrollmentId: "enrollment-1", weightedPercentage: 72.5, grade: "B", gradePoint: 3 },
    { enrollmentId: "enrollment-2", weightedPercentage: 100, grade: "A", gradePoint: 4 }
  ]
};

test("accepts percentage-only results when no institutional scale is active", () => {
  assert.equal(isCourseResults(valid, "offering-1"), true);
});

test("accepts results mapped to an explicit versioned institutional scheme", () => {
  assert.equal(isCourseResults(mapped, "offering-1"), true);
});

test("rejects cross-offering, malformed, duplicate, over-limit and over-disclosing results", () => {
  assert.equal(isCourseResults(valid, "offering-2"), false);
  assert.equal(isCourseResults({ ...valid, items: [{ ...valid.items[0] }, { ...valid.items[0] }] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, items: [{ ...valid.items[0], weightedPercentage: 101 }] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, items: [{ ...valid.items[0], studentName: "Not permitted" }] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, assessmentIds: ["assessment-1", "assessment-1"] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, gradingScheme: { grade: "A" } }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, limit: 500 }, "offering-1"), false);
  assert.equal(isCourseResults({ ...mapped, items: [{ ...mapped.items[0], grade: "F" }, mapped.items[1]] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...mapped, items: [{ ...mapped.items[0], gradePoint: 4 }, mapped.items[1]] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...mapped, items: [{ ...mapped.items[0], weightedPercentage: 80, grade: "B" }, mapped.items[1]] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...mapped, gradingScheme: { ...mapped.gradingScheme, bands: [{ grade: "A", minimumPercentage: 1, gradePoint: 4 }] } }, "offering-1"), false);
  assert.equal(isCourseResults({ ...mapped, gradingScheme: { ...mapped.gradingScheme, bands: [{ grade: "F", minimumPercentage: 0, gradePoint: 0 }, { grade: "F", minimumPercentage: 80, gradePoint: 4 }] } }, "offering-1"), false);
});
