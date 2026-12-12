import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isCourseResultSnapshot, isCourseResultSnapshotList } from "./gradebook-snapshots-contract.mjs";

const offering = "offering-1";
const snapshot = {
  snapshotId: "snapshot-1",
  courseOfferingId: offering,
  assessmentIds: ["assessment-1"],
  assessmentCount: 1,
  gradingScheme: null,
  items: [{ enrollmentId: "enrollment-1", weightedPercentage: 72.5 }],
  createdBy: "academic-registrar",
  createdAt: "2026-12-12T10:00:00.000Z",
  sourceHash: "a".repeat(64)
};

test("accepts bounded immutable snapshots and cursor history responses", () => {
  assert.equal(isCourseResultSnapshot(snapshot, offering), true);
  assert.equal(isCourseResultSnapshotList({ items: [snapshot], limit: 50, hasMore: false, nextCursor: null }, offering), true);
});

test("rejects cross-offering, malformed hashes, over-disclosing or inconsistent snapshot source data", () => {
  assert.equal(isCourseResultSnapshot(snapshot, "other-offering"), false);
  assert.equal(isCourseResultSnapshot({ ...snapshot, sourceHash: "not-a-hash" }, offering), false);
  assert.equal(isCourseResultSnapshot({ ...snapshot, tenantId: "must-not-be-exposed" }, offering), false);
  assert.equal(isCourseResultSnapshot({ ...snapshot, items: [{ ...snapshot.items[0], studentName: "Not permitted" }] }, offering), false);
  assert.equal(isCourseResultSnapshotList({ items: [snapshot], limit: 50, hasMore: true, nextCursor: null }, offering), false);
  assert.equal(isCourseResultSnapshotList({ items: [snapshot], limit: 50, hasMore: true, nextCursor: "snapshot-other" }, offering), false);
});

test("Gradebook workspace supports append-only snapshot creation, verified history and offering-change clearing", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("/results/snapshots"));
  assert.ok(source.includes("Create immutable snapshot"));
  assert.ok(source.includes("Load snapshot history"));
  assert.ok(source.includes("Load older snapshots"));
  assert.ok(source.includes("setResultSnapshots([])"));
  assert.ok(source.includes("snapshotLoadSequence.current += 1"));
  assert.ok(source.includes("snapshotMutationSequence.current += 1"));
  assert.ok(source.includes("Snapshots are append-only and cannot be edited or deleted."));
  assert.ok(source.includes("SHA-256 source hash"));
});
