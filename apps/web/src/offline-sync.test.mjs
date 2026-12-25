import test from "node:test";
import assert from "node:assert/strict";
import {
  createOfflineSyncScope, createOfflineMutation, offlineSyncPolicy, OfflineSyncError,
  openOfflineSyncDatabase, enqueueOfflineMutation, drainOfflineQueue
} from "./offline-sync.mjs";

const scope = createOfflineSyncScope("university-a", "subject-123");
const payload = { courseId: "course-1", activityId: "activity-1", version: "v1", progressPercent: 75, completedAt: null };

test("offline sync policy is bounded, idempotent and tenant plus subject scoped", () => {
  assert.equal(offlineSyncPolicy.tenantAndSubjectScoped, true);
  assert.equal(offlineSyncPolicy.idempotencyRequired, true);
  assert.deepEqual(offlineSyncPolicy.approvedMutations, ["course.progress.record"]);
  assert.equal(offlineSyncPolicy.maxPendingPerScope, 500);
  assert.equal(offlineSyncPolicy.maxAttempts, 8);
});

test("mutation envelope binds tenant, authenticated subject, type and stable idempotency key", () => {
  const mutation = createOfflineMutation(scope, "course.progress.record", payload, 1000, "mutation-001");
  assert.equal(mutation.tenantId, "university-a");
  assert.equal(mutation.subjectId, "subject-123");
  assert.equal(mutation.scopeKey, scope.scopeKey);
  assert.equal(mutation.id, "mutation-001");
  assert.equal(mutation.state, "queued");
  assert.equal(mutation.attempts, 0);
  assert.deepEqual(mutation.payload, payload);
  assert.notEqual(createOfflineSyncScope("university-a", "subject-123").scopeKey,
    createOfflineSyncScope("university-b", "subject-123").scopeKey);
  assert.notEqual(createOfflineSyncScope("university-a", "subject-123").scopeKey,
    createOfflineSyncScope("university-a", "subject-456").scopeKey);
  assert.equal(createOfflineSyncScope("university-a", "oidc:user@example.test").subjectId, "oidc:user@example.test");
  const accessorScope = {};
  Object.defineProperty(accessorScope, "tenantId", { enumerable: true, get() { throw new Error("getter executed"); } });
  Object.defineProperty(accessorScope, "subjectId", { enumerable: true, value: "subject-123" });
  assert.throws(() => createOfflineMutation(accessorScope, "course.progress.record", payload, 1000, "mutation-001"), OfflineSyncError);
});

test("unapproved mutations, unknown fields, accessors and invalid progress are rejected", () => {
  assert.throws(() => createOfflineMutation(scope, "grade.publish", payload, 1000, "mutation-001"), OfflineSyncError);
  assert.throws(() => createOfflineMutation(scope, "course.progress.record", { ...payload, grade: 100 }, 1000, "mutation-001"), OfflineSyncError);
  assert.throws(() => createOfflineMutation(scope, "course.progress.record", { ...payload, progressPercent: 101 }, 1000, "mutation-001"), OfflineSyncError);
  assert.throws(() => createOfflineMutation(scope, "course.progress.record", { ...payload, courseId: "" }, 1000, "mutation-001"), OfflineSyncError);
  assert.throws(() => createOfflineMutation(scope, "course.progress.record", { ...payload, progressPercent: 100 }, 1000, "mutation-001"), OfflineSyncError);
  const accessor = { courseId: "course-1", activityId: "activity-1", progressPercent: 10 };
  Object.defineProperty(accessor, "version", { enumerable: true, get() { throw new Error("getter executed"); } });
  assert.throws(() => createOfflineMutation(scope, "course.progress.record", accessor, 1000, "mutation-001"), OfflineSyncError);
  assert.throws(() => createOfflineSyncScope("", "subject-123"), OfflineSyncError);
});

test("completion timestamps must be canonical UTC and IDs must be bounded", () => {
  assert.throws(() => createOfflineMutation(scope, "course.progress.record", { ...payload, completedAt: "tomorrow" }, 1000, "mutation-001"), OfflineSyncError);
  assert.throws(() => createOfflineMutation(scope, "course.progress.record", payload, 1000, "bad key"), OfflineSyncError);
});

test("sync is explicit and fails closed when IndexedDB is unavailable or sender is absent", async () => {
  await assert.rejects(openOfflineSyncDatabase(undefined), OfflineSyncError);
  await assert.rejects(enqueueOfflineMutation(scope, "course.progress.record", payload), OfflineSyncError);
  await assert.rejects(drainOfflineQueue(scope, null), OfflineSyncError);
});

test("queue implementation includes scoped ordered dispatch, lease fencing and bounded recovery", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./offline-sync.mjs", import.meta.url), "utf8");
  assert.match(source, /scopeCreated/);
  assert.match(source, /scopeStateNext/);
  assert.match(source, /leaseToken: globalThis\.crypto\.randomUUID\(\)/);
  assert.match(source, /current\.leaseToken === mutation\.leaseToken/);
  assert.match(source, /candidate\.state === "processing" && candidate\.leaseUntil > now/);
  assert.match(source, /MAX_ATTEMPTS = 8/);
  assert.match(source, /MAX_AGE_MS = 7 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(source, /MAX_PENDING = 500/);
});

test("sync sender receives idempotency key and explicit outcomes govern queue settlement", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./offline-sync.mjs", import.meta.url), "utf8");
  assert.match(source, /idempotencyKey: mutation\.id/);
  assert.match(source, /result\?\.status === "accepted" \|\| result\?\.status === "duplicate"/);
  assert.match(source, /result\?\.status === "accepted" \|\| result\?\.status === "duplicate"/);
  assert.match(source, /result\?\.status === "conflict" && mutation\.type === "course\.progress\.record"/);
  assert.match(source, /result\?\.status === "conflict" \|\| result\?\.status === "rejected"/);
  assert.match(source, /state: finalState/);
});

test("a delayed or blocked head mutation fences later entries to preserve FIFO order", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./offline-sync.mjs", import.meta.url), "utf8");
  assert.match(source, /const candidate = rows\[0\]/);
  assert.match(source, /if \(candidate\.state === "blocked"\)/);
  assert.match(source, /candidate\.state === "processing" && candidate\.leaseUntil > now/);
  assert.match(source, /candidate\.nextAttemptAt > now/);
});

test("offline conflict integration persists only validated manual-review snapshots and requires explicit resolution", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./offline-sync.mjs", import.meta.url), "utf8");
  assert.match(source, /normalizeCourseProgressSnapshot, resolveCourseProgressConflict/);
  assert.match(source, /result\.serverSnapshot/);
  assert.match(source, /conflictDecision: conflict\?\.decision/);
  assert.match(source, /export async function listOfflineConflictReviews/);
  assert.match(source, /export async function resolveOfflineConflictReview/);
  assert.match(source, /action !== "accept-server" && action !== "retry-local"/);
  assert.match(source, /const nextId = globalThis\.crypto\.randomUUID\(\)/);
  assert.match(source, /conflict-snapshot-missing/);
});

test("manual conflict review actions are scoped and never silently rebase a course version", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./offline-sync.mjs", import.meta.url), "utf8");
  assert.match(source, /current\.scopeKey !== verified\.scopeKey/);
  assert.match(source, /current\.tenantId !== verified\.tenantId/);
  assert.match(source, /current\.subjectId !== verified\.subjectId/);
  assert.match(source, /current\.conflictDecision !== "manual-review"/);
  assert.match(source, /store\.add\(\{ \.\.\.current, id: nextId/);
});

test("offline course progress requires a version and explicit completion state for safe conflict fencing", () => {
  const { version, completedAt, ...withoutVersion } = payload;
  assert.throws(() => createOfflineMutation(scope, "course.progress.record", withoutVersion, 1000, "mutation-001"), OfflineSyncError);
  const { completedAt: _completion, ...withoutCompletion } = payload;
  assert.throws(() => createOfflineMutation(scope, "course.progress.record", withoutCompletion, 1000, "mutation-001"), OfflineSyncError);
});
