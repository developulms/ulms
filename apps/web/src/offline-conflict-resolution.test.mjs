import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCourseProgressSnapshot, resolveCourseProgressConflict, offlineConflictPolicy, OfflineConflictError } from "./offline-conflict-resolution.mjs";
const local = { courseId: "course-1", activityId: "activity-1", version: "v1", progressPercent: 70, completedAt: null, mutationId: "mutation-1" };
const server = { courseId: "course-1", activityId: "activity-1", version: "v1", progressPercent: 40, completedAt: null };

test("same-version local progress can advance monotonically without losing completion evidence", () => {
  const result = resolveCourseProgressConflict(local, server);
  assert.equal(result.decision, "retry-local");
  assert.equal(result.reason, "monotonic-progress-advance");
  assert.equal(result.payload.progressPercent, 70);
  assert.equal(result.payload.version, "v1");
});
test("server-ahead progress wins and identical state converges", () => {
  assert.deepEqual(resolveCourseProgressConflict(local, { ...server, progressPercent: 80 }), { decision: "server-wins", reason: "server-progress-is-ahead" });
  assert.equal(resolveCourseProgressConflict(local, { ...server, progressPercent: 70 }).decision, "converged");
});
test("course version changes and resource identity mismatches require manual review", () => {
  assert.deepEqual(resolveCourseProgressConflict(local, { ...server, version: "v2" }), { decision: "manual-review", reason: "course-version-changed" });
  assert.deepEqual(resolveCourseProgressConflict(local, { ...server, activityId: "activity-2" }), { decision: "manual-review", reason: "resource-identity-mismatch" });
});
test("completion timestamps are preserved conservatively and disagreement is not silently resolved", () => {
  const completed = "2026-12-20T10:00:00.000Z";
  const completedLocal = { ...local, progressPercent: 100, completedAt: completed };
  const serverIncomplete = { ...server, progressPercent: 80, completedAt: null };
  const result = resolveCourseProgressConflict(completedLocal, serverIncomplete);
  assert.equal(result.decision, "retry-local");
  assert.equal(result.payload.completedAt, completed);
  assert.equal(resolveCourseProgressConflict(completedLocal, { ...completedLocal, completedAt: "2026-12-20T11:00:00.000Z" }).decision, "manual-review");
});
test("malformed, accessor-backed and inconsistent snapshots fail closed", () => {
  assert.throws(() => resolveCourseProgressConflict(local, { ...server, progressPercent: 101 }), OfflineConflictError);
  assert.throws(() => resolveCourseProgressConflict(local, { ...server, progressPercent: 100 }), OfflineConflictError);
  const accessor = { ...server };
  Object.defineProperty(accessor, "version", { enumerable: true, get() { throw new Error("getter executed"); } });
  assert.throws(() => resolveCourseProgressConflict(local, accessor), OfflineConflictError);
  assert.equal(offlineConflictPolicy.automaticLastWriteWins, false);
  assert.equal(offlineConflictPolicy.neverDecrementProgress, true);
});

test("normalized conflict snapshots are detached, immutable, and reject hidden or accessor fields", () => {
  const source = { ...local };
  const normalized = normalizeCourseProgressSnapshot(source);
  source.progressPercent = 1;
  assert.equal(normalized.progressPercent, 70);
  assert.equal(Object.isFrozen(normalized), true);
  const hidden = { ...local };
  Object.defineProperty(hidden, "mutationId", { value: "hidden", enumerable: false });
  assert.throws(() => normalizeCourseProgressSnapshot(hidden), OfflineConflictError);
});
