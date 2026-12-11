import test from "node:test";
import assert from "node:assert/strict";
import { releasedResultsFilename, releasedResultsToCsv } from "./released-results-export.mjs";

const snapshot = {
  courseOfferingId: "offering-123",
  release: { releasedAt: "2026-12-10T12:00:00.000Z", releaseVersion: 2, releaseEventId: "event-123" },
  gradingScheme: { name: "Institutional \"Standard\"", version: 3 },
  assessmentCount: 2,
  items: [
    { weightedPercentage: 81.25, grade: "A", gradePoint: 4 },
    { weightedPercentage: 62.5 }
  ],
  snapshotId: "snapshot-123",
  sourceHash: "a".repeat(64)
};

test("exports one CSV row per published result with release evidence", () => {
  const csv = releasedResultsToCsv([snapshot]);
  assert.match(csv, /^\uFEFF"courseOfferingId"/);
  assert.match(csv, /"Institutional ""Standard"""/);
  assert.match(csv, /"81\.25","A","4"/);
  assert.match(csv, /"62\.5","",""/);
  assert.match(csv, /"snapshot-123","event-123","a{64}"/);
});

test("exports an empty, header-only file for no snapshots", () => {
  const csv = releasedResultsToCsv([]);
  assert.equal(csv.split("\r\n").length, 2);
});

test("neutralizes spreadsheet formula prefixes", () => {
  const malicious = { ...snapshot, gradingScheme: { name: "=HYPERLINK(\"https://example.invalid\")", version: 1 } };
  const csv = releasedResultsToCsv([malicious]);
  assert.match(csv, /"'=HYPERLINK/);
});

test("rejects malformed snapshot containers", () => {
  assert.throws(() => releasedResultsToCsv(null), TypeError);
  assert.throws(() => releasedResultsToCsv([{}]), TypeError);
});

test("creates a deterministic date-stamped filename", () => {
  assert.equal(releasedResultsFilename(new Date("2026-12-11T23:59:00.000Z")), "ulms-released-results-2026-12-11.csv");
});
