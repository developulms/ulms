import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_TTL_MS, MAX_TTL_MS, MAX_RECORD_BYTES, normalizeOfflineTtl, offlineRecordKey, serializeOfflineValue, validateOfflineScope, validateOfflineStoreName, offlineRecordKey } from "./offline/offline-store-policy.mjs";

const scope = { tenantId: "tenant-a", subjectId: "user-1" };

test("offline records require explicit tenant and verified subject scope and an approved data store", () => {
  assert.equal(validateOfflineScope(scope), true);
  assert.equal(validateOfflineScope({ tenantId: "tenant-a", subjectId: "" }), false);
  assert.equal(validateOfflineScope({ tenantId: "tenant-a", subjectId: "../user" }), false);
  assert.equal(validateOfflineStoreName("course-content"), true);
  assert.equal(validateOfflineStoreName("grade-results"), false);
  assert.equal(offlineRecordKey(scope, "course-content", "course-101"), '["tenant-a","user-1","course-content","course-101"]');
});

test("offline TTL is bounded and deterministic", () => {
  assert.equal(normalizeOfflineTtl(), DEFAULT_TTL_MS);
  assert.equal(normalizeOfflineTtl(MAX_TTL_MS), MAX_TTL_MS);
  assert.throws(() => normalizeOfflineTtl(59_999), RangeError);
  assert.throws(() => normalizeOfflineTtl(MAX_TTL_MS + 1), RangeError);
  assert.throws(() => normalizeOfflineTtl(Number.POSITIVE_INFINITY), RangeError);
});

test("offline payload serialization rejects sensitive keys, non-JSON values, cycles and oversized records", () => {
  assert.equal(serializeOfflineValue({ title: "Course overview", sections: ["Intro", "Reading"] }), JSON.stringify({ title: "Course overview", sections: ["Intro", "Reading"] }));
  for (const value of [
    { accessToken: "secret" }, { studentEmail: "person@example.test" }, { gradeScore: 90 },
    { paymentStatus: "paid" }, { nested: { password: "x" } }, { amount: Number.NaN }, { callback() {} },
    Object.assign(Object.create({ inherited: true }), { title: "x" })
  ]) assert.throws(() => serializeOfflineValue(value), TypeError);
  const cyclic = {}; cyclic.self = cyclic;
  assert.throws(() => serializeOfflineValue(cyclic), TypeError);
  assert.throws(() => serializeOfflineValue({ text: "x".repeat(MAX_RECORD_BYTES) }), RangeError);
});

test("offline composite keys cannot collide across delimiter-containing tenant and subject identifiers", () => {
  const first = offlineRecordKey({ tenantId: "a:b", subjectId: "c" }, "course-content", "record");
  const second = offlineRecordKey({ tenantId: "a", subjectId: "b:c" }, "course-content", "record");
  assert.notEqual(first, second);
});
