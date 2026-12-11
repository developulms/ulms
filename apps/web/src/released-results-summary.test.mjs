import test from "node:test";
import assert from "node:assert/strict";
import { summarizeReleasedResults } from "./released-results-summary.mjs";

const snapshot = (courseOfferingId, releasedAt) => ({
  courseOfferingId,
  release: { releasedAt }
});

test("summarizes loaded snapshots, distinct offerings and newest release", () => {
  assert.deepEqual(summarizeReleasedResults([
    snapshot("offering-a", "2026-12-01T10:00:00.000Z"),
    snapshot("offering-a", "2026-12-05T10:00:00.000Z"),
    snapshot("offering-b", "2026-12-03T10:00:00.000Z")
  ]), {
    snapshotCount: 3,
    courseOfferingCount: 2,
    latestReleasedAt: "2026-12-05T10:00:00.000Z"
  });
});

test("returns a safe empty summary", () => {
  assert.deepEqual(summarizeReleasedResults([]), {
    snapshotCount: 0,
    courseOfferingCount: 0,
    latestReleasedAt: null
  });
});

test("rejects malformed snapshots and invalid release timestamps", () => {
  assert.throws(() => summarizeReleasedResults(null), TypeError);
  assert.throws(() => summarizeReleasedResults([{}]), TypeError);
  assert.throws(() => summarizeReleasedResults([snapshot("offering-a", "not-a-date")]), TypeError);
});

test("normalizes release timestamps to ISO UTC", () => {
  assert.equal(
    summarizeReleasedResults([snapshot("offering-a", "2026-12-05T12:00:00+02:00")]).latestReleasedAt,
    "2026-12-05T10:00:00.000Z"
  );
});
