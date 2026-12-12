import test from "node:test";
import assert from "node:assert/strict";
import { isGradingScheme, isGradingSchemeList } from "./gradebook-schemes-contract.mjs";

const scheme = {
  gradingSchemeId: "scheme-1", courseOfferingId: "offering-1", version: 1,
  name: "Institutional scale", status: "draft",
  bands: [
    { grade: "F", minimumPercentage: 0, gradePoint: 0 },
    { grade: "A", minimumPercentage: 80, gradePoint: 4 }
  ],
  createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z"
};

test("accepts a bounded course-offering scheme list", () => {
  assert.equal(isGradingSchemeList({ items: [scheme], limit: 100 }, "offering-1"), true);
  assert.equal(isGradingScheme(scheme, "offering-1"), true);
});

test("rejects wrong offering, invalid bands, unsupported metadata and duplicate versions", () => {
  assert.equal(isGradingSchemeList({ items: [scheme], limit: 100 }, "offering-2"), false);
  assert.equal(isGradingScheme({ ...scheme, bands: [{ grade: "A", minimumPercentage: 10, gradePoint: 4 }] }, "offering-1"), false);
  assert.equal(isGradingScheme({ ...scheme, secretActorId: "not exposed" }, "offering-1"), false);
  assert.equal(isGradingSchemeList({ items: [scheme, scheme], limit: 100 }, "offering-1"), false);
});
