import test from "node:test";
import assert from "node:assert/strict";
import {
  createOfflineScope, offlineCachePolicy, putOfflineRecord, getOfflineRecord,
  clearOfflineScope, openOfflineDatabase, OfflineCacheError
} from "./offline-cache.mjs";

test("offline cache policy is allowlisted, bounded, and user plus tenant scoped", () => {
  const policy = offlineCachePolicy();
  assert.equal(policy.userAndTenantScoped, true);
  assert.deepEqual(policy.approvedCollections, [
    "course-content", "course-outline", "academic-calendar", "library-metadata"
  ]);
  assert.equal(policy.maxRecordBytes, 512 * 1024);
  assert.equal(policy.maxTtlMs, 7 * 24 * 60 * 60 * 1000);
});

test("offline scope requires a valid tenant and authenticated subject", () => {
  assert.deepEqual(createOfflineScope("university-a", "subject-123"), {
    tenantId: "university-a", subjectId: "subject-123", scopeKey: '["university-a","subject-123"]'
  });
  assert.throws(() => createOfflineScope("", "subject-123"), OfflineCacheError);
  assert.throws(() => createOfflineScope("university-a", ""), OfflineCacheError);
  assert.throws(() => createOfflineScope("university-a", "subject\n123"), OfflineCacheError);
  assert.notEqual(createOfflineScope("a:b", "c").scopeKey, createOfflineScope("a", "b:c").scopeKey);
});

test("sensitive categories, unapproved collections and malformed records are rejected before storage", async () => {
  const scope = createOfflineScope("university-a", "subject-123");
  await assert.rejects(putOfflineRecord(scope, "grades", "g-1", { score: 90 }), OfflineCacheError);
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", { accessToken: "secret" }), OfflineCacheError);
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", { html: "<script>alert(1)</script>" }), OfflineCacheError);
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", { title: "Contact: person@example.test" }), OfflineCacheError);
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", { title: "Call +31 6 1234 5678" }), OfflineCacheError);
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", "untyped payload"), OfflineCacheError);
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", { profile: { email: "private@example.test" } }), OfflineCacheError);
  const accessor = {};
  Object.defineProperty(accessor, "title", { enumerable: true, get() { throw new Error("getter executed"); } });
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", accessor), OfflineCacheError);
  const accessorArray = [];
  Object.defineProperty(accessorArray, "0", { enumerable: true, configurable: true, get() { throw new Error("array getter executed"); } });
  accessorArray.length = 1;
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", { subjectCodes: accessorArray }), OfflineCacheError);
  const sparseArray = new Array(1);
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", { subjectCodes: sparseArray }), OfflineCacheError);
  const cyclic = {}; cyclic.self = cyclic;
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", cyclic), OfflineCacheError);
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", { title: "x" }, { ttlMs: 8 * 24 * 60 * 60 * 1000 }), OfflineCacheError);
  await assert.rejects(putOfflineRecord(scope, "course-content", "c-1", { title: "x" }, { ttlMs: 10 }), OfflineCacheError);
});

test("IndexedDB unavailability is explicit and does not fall back to unscoped storage", async () => {
  await assert.rejects(openOfflineDatabase(undefined), OfflineCacheError);
  const scope = createOfflineScope("university-a", "subject-123");
  await assert.rejects(getOfflineRecord(scope, "course-content", "c-1"), OfflineCacheError);
  await assert.rejects(clearOfflineScope(scope), OfflineCacheError);
});
