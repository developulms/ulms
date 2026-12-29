const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizePlatformConfigRecord } = require("../dist/platform/platform-config-registry-policy");

const valid = {
  key: "academic.registration.window",
  scope: "tenant",
  version: 1,
  value: { enabled: true, opensAt: "2027-01-10T08:00:00Z", limits: [10, 20] }
};

test("normalizes valid tenant and platform registry records into immutable JSON data", () => {
  const tenant = normalizePlatformConfigRecord(valid);
  assert.equal(tenant.scope, "tenant");
  assert.equal(tenant.key, valid.key);
  assert.equal(tenant.version, 1);
  assert.deepEqual(tenant.value, valid.value);
  assert.equal(Object.isFrozen(tenant), true);
  assert.equal(Object.isFrozen(tenant.value), true);
  assert.equal(Object.isFrozen(tenant.value.limits), true);
  const platform = normalizePlatformConfigRecord({ ...valid, scope: "platform" });
  assert.equal(platform.scope, "platform");
});

test("copies caller input so later mutation cannot change normalized data", () => {
  const source = { enabled: true, nested: { limit: 3 } };
  const result = normalizePlatformConfigRecord({ ...valid, value: source });
  source.nested.limit = 99;
  assert.equal(result.value.nested.limit, 3);
});

test("rejects malformed keys, scopes, versions and extra record properties", () => {
  for (const key of ["", "Academic.Term", "../secret", "a space", "1starts-with-number"]) {
    assert.throws(() => normalizePlatformConfigRecord({ ...valid, key }), /namespaced identifier/);
  }
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, scope: "global" }), /scope/);
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, version: 0 }), /positive safe integer/);
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, version: 1.5 }), /positive safe integer/);
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, unexpected: true }), /plain object/);
});

test("rejects accessors, inherited properties and hostile reflection without invoking getters", () => {
  let invoked = false;
  const accessor = { scope: "tenant", version: 1, value: {} };
  Object.defineProperty(accessor, "key", { enumerable: true, get() { invoked = true; return valid.key; } });
  assert.throws(() => normalizePlatformConfigRecord(accessor), /plain object/);
  assert.equal(invoked, false);

  const inherited = Object.create({ key: valid.key });
  inherited.scope = "tenant";
  inherited.version = 1;
  inherited.value = {};
  assert.throws(() => normalizePlatformConfigRecord(inherited), /plain object/);

  const hostile = new Proxy({ ...valid }, { ownKeys() { throw new Error("blocked"); } });
  assert.throws(() => normalizePlatformConfigRecord(hostile), /plain object/);
});

test("rejects secrets, non-JSON values and unsafe object keys", () => {
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, value: { apiToken: "do-not-store" } }), /secret manager/);
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, value: { amount: Number.NaN } }), /finite/);
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, value: { callback() {} } }), /plain JSON-compatible/);
  const polluted = JSON.parse('{"__proto__":{"polluted":true}}');
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, value: polluted }), /forbidden/);
});

test("rejects malformed arrays, excessive nesting and node counts", () => {
  const sparse = [];
  sparse.length = 2;
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, value: sparse }), /dense own data arrays/);
  let deep = {};
  let cursor = deep;
  for (let i = 0; i < 18; i += 1) { cursor.child = {}; cursor = cursor.child; }
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, value: deep }), /nesting depth/);
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, value: Array.from({ length: 2100 }, (_, i) => i) }), /node count/);
});

test("rejects missing and non-object records", () => {
  assert.throws(() => normalizePlatformConfigRecord(null), /plain object/);
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, value: undefined }), /value is required/);
});


test("rejects descriptor-spoofing proxies in records and nested JSON values", () => {
  const spoofedRecord = new Proxy({ ...valid }, {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "scope" && descriptor) return { ...descriptor, value: "platform" };
      return descriptor;
    }
  });
  assert.throws(() => normalizePlatformConfigRecord(spoofedRecord), /plain object/);

  const nested = new Proxy({ enabled: true }, {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "enabled" && descriptor) return { ...descriptor, value: false };
      return descriptor;
    }
  });
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, value: nested }), /plain JSON-compatible/);

  const array = new Proxy([1, 2], {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "0" && descriptor) return { ...descriptor, value: 999 };
      return descriptor;
    }
  });
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, value: array }), /plain data arrays/);
});

test("rejects configuration revisions outside the persisted BSON int32 range", () => {
  assert.equal(normalizePlatformConfigRecord({ ...valid, version: 2_147_483_647 }).version, 2_147_483_647);
  assert.throws(() => normalizePlatformConfigRecord({ ...valid, version: 2_147_483_648 }), /positive safe integer/);
});
