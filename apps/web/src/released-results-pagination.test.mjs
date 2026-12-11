import test from "node:test";
import assert from "node:assert/strict";
import { containsDuplicateSnapshotIds } from "./released-results-pagination.mjs";

const snapshot = id => ({ snapshotId: id });
test("accepts unique IDs on the first page", () => {
  assert.equal(containsDuplicateSnapshotIds(new Set(), [snapshot("a"), snapshot("b")]), false);
});
test("rejects IDs already loaded on an earlier page", () => {
  assert.equal(containsDuplicateSnapshotIds(new Set(["a"]), [snapshot("b"), snapshot("a")]), true);
});
test("rejects duplicates within one incoming page", () => {
  assert.equal(containsDuplicateSnapshotIds(new Set(), [snapshot("a"), snapshot("a")]), true);
});
test("fails closed for malformed tracking state or snapshot identifiers", () => {
  assert.equal(containsDuplicateSnapshotIds([], [snapshot("a")]), true);
  assert.equal(containsDuplicateSnapshotIds(new Set(), [{}]), true);
  assert.equal(containsDuplicateSnapshotIds(new Set(), null), true);
});
