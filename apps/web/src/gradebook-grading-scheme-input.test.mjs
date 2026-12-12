import test from "node:test";
import assert from "node:assert/strict";
import { buildGradebookGradingSchemePayload, isGradingSchemeList } from "./gradebook-grading-scheme-input.mjs";

const rows = "0,50,F,0\n50,60,D,1\n60,70,C,2\n70,80,B,3\n80,100,A,4";

test("builds a complete contiguous grading scheme using integer basis points", () => {
  const result = buildGradebookGradingSchemePayload("ug-2026", "Undergraduate 2026", rows);
  assert.equal(result.code, "UG-2026");
  assert.deepEqual(result.bands.map(band => [band.minimumBasisPoints, band.maximumBasisPoints]), [
    [0, 5000], [5000, 6000], [6000, 7000], [7000, 8000], [8000, 10000]
  ]);
});

test("rejects gaps, overlaps, incomplete coverage, duplicate grades and invalid ranges", () => {
  for (const invalid of [
    "0,40,F,0\n50,100,A,4",
    "0,60,F,0\n50,100,A,4",
    "0,50,F,0\n50,90,A,4",
    "0,50,F,0\n50,100,F,4",
    "0,50,F,0\n50,100,A,11"
  ]) assert.throws(() => buildGradebookGradingSchemePayload("UG", "Undergraduate", invalid));
});

test("validates bounded versioned scheme registers and rejects cross-shape or malformed data", () => {
  const item = {
    _id: "scheme-1", code: "UG", name: "Undergraduate", version: 1, status: "draft",
    bands: [{ minimumBasisPoints: 0, maximumBasisPoints: 5000, grade: "F", gradePoint: 0 },
      { minimumBasisPoints: 5000, maximumBasisPoints: 10000, grade: "A", gradePoint: 4 }],
    updatedAt: "2026-12-12T10:00:00.000Z"
  };
  assert.equal(isGradingSchemeList({ items: [item], limit: 100 }), true);
  assert.equal(isGradingSchemeList({ items: [{ ...item, tenantId: "tenant-a" }], limit: 100 }), false);
  assert.equal(isGradingSchemeList({ items: [{ ...item, bands: [{ ...item.bands[0], minimumBasisPoints: 10 }, item.bands[1]] }], limit: 100 }), false);
  assert.equal(isGradingSchemeList({ items: [item, item], limit: 100 }), false);
});
