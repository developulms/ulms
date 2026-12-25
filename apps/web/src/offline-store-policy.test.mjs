import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_TTL_MS, MAX_TTL_MS, MAX_RECORD_BYTES, normalizeOfflineTtl, offlineRecordKey, serializeOfflineValue, snapshotOfflineScope, validateOfflineScope, validateOfflineStoreName } from "./offline/offline-store-policy.mjs";

const scope = { tenantId: "tenant-a", subjectId: "user-1" };

test("offline records require explicit own-data tenant and verified subject scope", () => {
  assert.equal(validateOfflineScope(scope), true);
  assert.equal(validateOfflineScope({ tenantId: "tenant-a", subjectId: "" }), false);
  assert.equal(validateOfflineScope({ tenantId: "tenant-a", subjectId: "../user" }), false);
  assert.equal(validateOfflineScope(Object.assign(Object.create({ tenantId: "tenant-a" }), { subjectId: "user-1" })), false);
  const inherited = Object.create({ tenantId: "tenant-a" }); inherited.subjectId = "user-1";
  assert.equal(validateOfflineScope(inherited), false);
  const accessor = { subjectId: "user-1" }; let invoked = false;
  Object.defineProperty(accessor, "tenantId", { enumerable: true, get() { invoked = true; return "tenant-a"; } });
  assert.equal(validateOfflineScope(accessor), false); assert.equal(invoked, false);
  const hidden = { ...scope }; Object.defineProperty(hidden, "extra", { value: "x", enumerable: false });
  assert.equal(validateOfflineScope(hidden), false);
  const symbol = { ...scope }; symbol[Symbol("scope")] = "x";
  assert.equal(validateOfflineScope(symbol), false);
  const hostile = new Proxy({ ...scope }, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(validateOfflineScope(hostile), false);
  const snap = snapshotOfflineScope(scope);
  assert.deepEqual(snap, scope); assert.ok(Object.isFrozen(snap));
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

test("offline payload snapshots reject getters, hidden fields, symbols, sparse arrays and extra array properties", () => {
  let invoked = false; const getter = {};
  Object.defineProperty(getter, "title", { enumerable: true, get() { invoked = true; return "not safe"; } });
  assert.throws(() => serializeOfflineValue(getter), TypeError); assert.equal(invoked, false);
  const hidden = { title: "Course" }; Object.defineProperty(hidden, "private", { value: "x", enumerable: false });
  assert.throws(() => serializeOfflineValue(hidden), TypeError);
  const symbol = { title: "Course" }; symbol[Symbol("extra")] = "x";
  assert.throws(() => serializeOfflineValue(symbol), TypeError);
  const sparse = []; sparse.length = 2; sparse[1] = "hole";
  assert.throws(() => serializeOfflineValue(sparse), TypeError);
  const extra = ["course"]; extra.metadata = "unexpected";
  assert.throws(() => serializeOfflineValue(extra), TypeError);
  const hostile = new Proxy({ title: "Course" }, { ownKeys() { throw new Error("blocked"); } });
  assert.throws(() => serializeOfflineValue(hostile), TypeError);
});

test("offline composite keys cannot collide across delimiter-containing tenant and subject identifiers", () => {
  const first = offlineRecordKey({ tenantId: "a:b", subjectId: "c" }, "course-content", "record");
  const second = offlineRecordKey({ tenantId: "a", subjectId: "b:c" }, "course-content", "record");
  assert.notEqual(first, second);
});

import { isOfflineRecordExpired } from "./offline/offline-store-policy.mjs";

test("expired offline records are detected only against safe integer timestamps", () => {
  assert.equal(isOfflineRecordExpired(100, 100), true);
  assert.equal(isOfflineRecordExpired(99, 100), true);
  assert.equal(isOfflineRecordExpired(101, 100), false);
  assert.equal(isOfflineRecordExpired(Number.NaN, 100), true);
  assert.equal(isOfflineRecordExpired(100, Number.POSITIVE_INFINITY), true);
});


test("offline payload traversal is bounded before serialization", () => {
  assert.throws(() => serializeOfflineValue({ items: Array.from({ length: 2000 }, () => Array.from({ length: 4 }, () => "x")) }), RangeError);
  assert.throws(() => serializeOfflineValue({ first: "a".repeat(150000), second: "b".repeat(120000) }), RangeError);
  const manyFields = Object.fromEntries(Array.from({ length: 201 }, (_, index) => ["field" + index, true]));
  assert.throws(() => serializeOfflineValue(manyFields), TypeError);
});
