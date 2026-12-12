import test from "node:test";
import assert from "node:assert/strict";
import { isReleasedHistory } from "./released-results-contract.mjs";

const ids = [
  "123e4567-e89b-42d3-a456-426614174000",
  "123e4567-e89b-42d3-a456-426614174001",
  "123e4567-e89b-42d3-a456-426614174002",
  "123e4567-e89b-42d3-a456-426614174003",
  "123e4567-e89b-42d3-a456-426614174004",
  "123e4567-e89b-42d3-a456-426614174005"
];
const snapshot = {
  snapshotId: ids[0], courseOfferingId: ids[1], assessmentIds: [ids[2]], assessmentCount: 1,
  gradingScheme: { gradingSchemeId: ids[2], version: 3, name: "Institutional scale" },
  items: [{ enrollmentId: ids[3], weightedPercentage: 87.5, grade: "A", gradePoint: 4 }],
  createdAt: "2026-12-01T10:00:00.000Z", sourceHash: "a".repeat(64),
  release: { releaseEventId: ids[4], releaseVersion: 2, releasedAt: "2026-12-01T11:00:00.000Z" }
};
const page = { items: [snapshot], limit: 100, hasMore: false, nextCursor: null };
test("accepts a complete released snapshot history page", () => {
  assert.equal(isReleasedHistory(page), true);
  assert.equal(isReleasedHistory({ items: [], limit: 100, hasMore: false, nextCursor: null }), true);
});
test("validates cursor and hasMore consistency", () => {
  assert.equal(isReleasedHistory({ ...page, hasMore: true, nextCursor: ids[5] }), true);
  assert.equal(isReleasedHistory({ ...page, hasMore: false, nextCursor: ids[5] }), false);
  assert.equal(isReleasedHistory({ ...page, hasMore: true, nextCursor: "bad-cursor" }), false);
});
test("rejects malformed snapshots, hash, release and assessment counts", () => {
  for (const patch of [
    { sourceHash: "tampered" }, { assessmentCount: 2 },
    { assessmentIds: [] }, { createdAt: "not-a-date" },
    { release: { ...snapshot.release, releaseVersion: 0 } }
  ]) {
    assert.equal(isReleasedHistory({ ...page, items: [{ ...snapshot, ...patch }] }), false);
  }
});
test("rejects duplicate snapshots and identity-bearing student resource fields", () => {
  assert.equal(isReleasedHistory({ ...page, items: [snapshot, snapshot] }), false);
  assert.equal(isReleasedHistory({ ...page, items: [{ ...snapshot, studentResourceId: "private-id" }] }), false);
  assert.equal(isReleasedHistory({ ...page, items: [{ ...snapshot, items: [{ ...snapshot.items[0], studentResourceId: "private-id" }] }] }), false);
});
test("rejects out-of-range scores and invalid grading schemes", () => {
  assert.equal(isReleasedHistory({ ...page, items: [{ ...snapshot, items: [{ ...snapshot.items[0], weightedPercentage: 101 }] }] }), false);
  assert.equal(isReleasedHistory({ ...page, items: [{ ...snapshot, gradingScheme: { ...snapshot.gradingScheme, version: 0 } }] }), false);
});

test("accepts valid opaque tenant course-offering and enrollment identifiers", () => {
  const opaque = {
    ...snapshot,
    courseOfferingId: "course-offering-2026-a",
    items: [{ ...snapshot.items[0], enrollmentId: "enrollment-2026-a" }]
  };
  assert.equal(isReleasedHistory({ ...page, items: [opaque] }), true);
  assert.equal(isReleasedHistory({ ...page, items: [{ ...opaque, courseOfferingId: "../other-tenant" }] }), false);
});


test("student results clear previously loaded records when a later page or refresh fails", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  const catchStart = source.indexOf("} catch (cause) {");
  const catchEnd = source.indexOf("} finally {", catchStart);
  assert.ok(catchStart >= 0 && catchEnd > catchStart);
  const failurePath = source.slice(catchStart, catchEnd);
  for (const required of [
    "setItems([]);",
    "setNextCursor(null);",
    "setHasMore(false);",
    "consumedCursors.current.clear();",
    "loadedSnapshotIds.current.clear();",
    "setLoaded(false);"
  ]) assert.ok(failurePath.includes(required), "missing fail-closed reset: " + required);
  assert.ok(failurePath.indexOf("setItems([]);") < failurePath.indexOf("setError("));
});
