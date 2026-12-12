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

test("rejects cross-offering, malformed, duplicate, over-limit and over-disclosing results", () => {
  assert.equal(isCourseResults(valid, "offering-2"), false);
  assert.equal(isCourseResults({ ...valid, items: [{ ...valid.items[0] }, { ...valid.items[0] }] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, items: [{ ...valid.items[0], weightedPercentage: 101 }] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, items: [{ ...valid.items[0], studentName: "Not permitted" }] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, assessmentIds: ["assessment-1", "assessment-1"] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, gradingScheme: { grade: "A" } }, "offering-1"), false);
  assert.equal(isCourseResults({ ...valid, limit: 500 }, "offering-1"), false);
});


test("accepts percentage results mapped by the exact active scheme version", () => {
  const scheme = {
    gradingSchemeId: "scheme-1",
    version: 3,
    name: "Institutional scale",
    bands: [
      { grade: "F", minimumPercentage: 0, gradePoint: 0 },
      { grade: "C", minimumPercentage: 50, gradePoint: 2 },
      { grade: "A", minimumPercentage: 80, gradePoint: 4 }
    ]
  };
  const mapped = {
    ...valid,
    gradingScheme: scheme,
    items: [
      { enrollmentId: "enrollment-1", weightedPercentage: 72.5, grade: "C", gradePoint: 2 },
      { enrollmentId: "enrollment-2", weightedPercentage: 100, grade: "A", gradePoint: 4 }
    ]
  };
  assert.equal(isCourseResults(mapped, "offering-1"), true);
  assert.equal(isCourseResults({ ...mapped, items: [{ ...mapped.items[0], grade: "A" }, mapped.items[1]] }, "offering-1"), false);
  assert.equal(isCourseResults({ ...mapped, items: [{ ...mapped.items[0], gradePoint: 4 }, mapped.items[1]] }, "offering-1"), false);
});

test("rejects malformed active scheme bands and fabricated grade mappings without an active scheme", () => {
  const scheme = {
    gradingSchemeId: "scheme-1", version: 1, name: "Invalid",
    bands: [
      { grade: "F", minimumPercentage: 10, gradePoint: 0 },
      { grade: "A", minimumPercentage: 80, gradePoint: 4 }
    ]
  };
  assert.equal(isCourseResults({ ...valid, gradingScheme: scheme }, "offering-1"), false);
  assert.equal(isCourseResults({
    ...valid,
    items: [{ enrollmentId: "enrollment-1", weightedPercentage: 72.5, grade: "C", gradePoint: 2 }]
  }, "offering-1"), false);
});

test("Gradebook Results UI renders grade mapping only when the API supplies an active scheme", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("courseResults.gradingScheme && <><th scope=\"col\">Grade</th><th scope=\"col\">Grade points</th></>"));
  assert.ok(source.includes("item.gradePoint?.toFixed(2)"));
  assert.ok(source.includes("no default grading scale is assumed."));
  assert.ok(source.includes("result.gradingScheme.name + \" version \" + result.gradingScheme.version"));
});