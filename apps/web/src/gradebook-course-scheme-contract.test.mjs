import test from "node:test";
import assert from "node:assert/strict";
import { buildCourseGradingSchemePayload, isCourseGradingSchemeList } from "./gradebook-course-scheme-contract.mjs";

const rows = "A,80,4\nF,0,0\nC,50,2";
const scheme = {
  _id: "scheme-1", courseOfferingId: "offering-1", version: 1, name: "Institutional scale",
  bands: [
    { grade: "F", minimumPercentage: 0, gradePoint: 0 },
    { grade: "C", minimumPercentage: 50, gradePoint: 2 },
    { grade: "A", minimumPercentage: 80, gradePoint: 4 }
  ],
  status: "draft", createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z"
};

test("builds a sorted institution-defined grading scheme without assuming a default scale", () => {
  const result = buildCourseGradingSchemePayload("Institutional scale", rows);
  assert.deepEqual(result, { name: "Institutional scale", bands: scheme.bands });
});

test("rejects duplicate grades/thresholds, missing zero threshold and out-of-range values", () => {
  for (const invalid of [
    "F,0,0\nF,80,4",
    "F,0,0\nA,0,4",
    "F,10,0\nA,80,4",
    "F,0,0\nA,80,11"
  ]) assert.throws(() => buildCourseGradingSchemePayload("Institutional scale", invalid));
});

test("validates bounded course-offering scheme registers and rejects cross-offering or unsafe projections", () => {
  assert.equal(isCourseGradingSchemeList({ items: [scheme], limit: 100 }, "offering-1"), true);
  assert.equal(isCourseGradingSchemeList({ items: [scheme], limit: 100 }, "offering-2"), false);
  assert.equal(isCourseGradingSchemeList({ items: [{ ...scheme, tenantId: "tenant-a" }], limit: 100 }, "offering-1"), false);
  assert.equal(isCourseGradingSchemeList({ items: [scheme, scheme], limit: 100 }, "offering-1"), false);
});
