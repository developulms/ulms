const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createPlatformConfigChange, createPlatformConfigApproval, createPlatformConfigSyncIntent
} = require("../dist/platform/platform-config-policy");
const base = {
  changeId: "change-1", key: "VITE_PUBLIC_API_URL", environment: "preview",
  operation: "set", valueKind: "plain", value: "https://api.example.invalid",
  revision: 1, requestedBy: "admin-1", requestedAt: "2026-12-01T10:00:00Z"
};
test("creates immutable pending config changes", () => {
  const change = createPlatformConfigChange(base);
  assert.equal(change.status, "pending_approval");
  assert.ok(Object.isFrozen(change));
});
test("secrets are references only and sensitive names reject plaintext", () => {
  const secret = createPlatformConfigChange({
    ...base, key: "DATABASE_PASSWORD", valueKind: "secret_reference",
    value: undefined, secretReference: "secret://vault/ulms/database-password#v4"
  });
  assert.equal(secret.secretReference, "secret://vault/ulms/database-password#v4");
  assert.throws(() => createPlatformConfigChange({ ...base, key: "DATABASE_PASSWORD" }), TypeError);
  assert.throws(() => createPlatformConfigChange({ ...base, key: "AWS_ACCESS_KEY_ID" }), TypeError);
  for (const secretReference of [
    "secret://vault/../outside", "secret://vault/ulms//password", "secret://vault/ulms/./password"
  ]) {
    assert.throws(() => createPlatformConfigChange({
      ...base, valueKind: "secret_reference", value: undefined, secretReference
    }), TypeError);
  }
  assert.throws(() => createPlatformConfigChange({
    ...base, valueKind: "secret_reference", value: "raw-secret",
    secretReference: "secret://vault/secret"
  }), TypeError);
});
test("delete changes carry no value", () => {
  assert.equal(createPlatformConfigChange({ ...base, operation: "delete", valueKind: undefined, value: undefined }).operation, "delete");
  assert.throws(() => createPlatformConfigChange({ ...base, operation: "delete" }), TypeError);
});
test("rejects malformed keys, values, revisions and timestamps", () => {
  assert.throws(() => createPlatformConfigChange({ ...base, key: "lower_case" }), TypeError);
  assert.throws(() => createPlatformConfigChange({ ...base, revision: 0 }), TypeError);
  assert.throws(() => createPlatformConfigChange({ ...base, value: "" }), TypeError);
  assert.throws(() => createPlatformConfigChange({ ...base, requestedAt: "2026-02-30T10:00:00Z" }), TypeError);
  assert.throws(() => createPlatformConfigChange({ ...base, rawSecret: "leak" }), TypeError);
  let coerced = false;
  const hostileKey = { [Symbol.toPrimitive]() { coerced = true; throw new Error("coercion executed"); } };
  assert.throws(() => createPlatformConfigChange({ ...base, key: hostileKey }), TypeError);
  assert.equal(coerced, false);
  assert.throws(() => createPlatformConfigChange({ ...base, ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => ["extra" + i, true])) }), /could not be safely inspected/);
});
test("approval requires independent approver and authorization/audit references", () => {
  const approval = createPlatformConfigApproval({
    changeId: "change-1", requesterId: "admin-1", approverId: "admin-2",
    approvedAt: "2026-12-01T11:00:00Z", authorizationReference: "grant-1", auditReference: "audit-1"
  });
  assert.ok(Object.isFrozen(approval));
  assert.throws(() => createPlatformConfigApproval({
    changeId: "change-1", requesterId: "admin-1", approverId: "admin-1",
    approvedAt: "2026-12-01T11:00:00Z", authorizationReference: "grant-1", auditReference: "audit-1"
  }), TypeError);
});
test("Vercel sync intent is versioned, idempotent and bound to independent approval", () => {
  const change = createPlatformConfigChange({
    ...base, environment: "production", revision: 2,
    requestedAt: "2026-12-01T10:00:00Z"
  });
  const approval = createPlatformConfigApproval({
    changeId: "change-1", requesterId: "admin-1", approverId: "admin-2",
    approvedAt: "2026-12-01T11:00:00Z", authorizationReference: "grant-1", auditReference: "audit-1"
  });
  const sync = {
    changeId: "change-1", revision: 2, target: "production", provider: "vercel",
    idempotencyKey: "sync-1", requestedAt: "2026-12-01T12:00:00Z"
  };
  const intent = createPlatformConfigSyncIntent(sync, change, approval);
  assert.equal(intent.status, "queued");
  assert.equal(intent.changeId, change.changeId);
  assert.ok(Object.isFrozen(intent));
  assert.throws(() => createPlatformConfigSyncIntent({ ...sync, provider: "other" }, change, approval), TypeError);
  assert.throws(() => createPlatformConfigSyncIntent(sync, change, { ...approval, approverId: "admin-1" }), /independent approval/);
  assert.throws(() => createPlatformConfigSyncIntent(sync, { ...change, revision: 1 }, approval), /exact pending configuration change/);
  assert.throws(() => createPlatformConfigSyncIntent({ ...sync, requestedAt: "2026-12-01T10:30:00Z" }, change, approval), /independent approval/);
  assert.throws(() => createPlatformConfigSyncIntent(sync, change), TypeError);
  assert.throws(() => createPlatformConfigSyncIntent(sync, { ...change, secretValue: "must-not-be-accepted" }, approval), /unsupported fields/);
  assert.throws(() => createPlatformConfigSyncIntent(sync, { ...change, key: "DATABASE_PASSWORD" }, approval), /Sensitive config keys require a secret reference/);
  assert.throws(() => createPlatformConfigSyncIntent(sync, { ...change, value: "" }, approval), /Plain config values must be non-empty/);
  assert.throws(() => createPlatformConfigSyncIntent(sync, change, { ...approval, rawSecret: "must-not-be-accepted" }), /unsupported fields/);
});

test("policy snapshots reject accessors, symbols and hostile proxy traps", () => {
  let invoked = false;
  const accessor = { ...base };
  Object.defineProperty(accessor, "value", { enumerable: true, get() { invoked = true; throw new Error("getter executed"); } });
  assert.throws(() => createPlatformConfigChange(accessor), TypeError);
  assert.equal(invoked, false);
  assert.throws(() => createPlatformConfigChange({ ...base, [Symbol("hidden")]: true }), /symbol fields/);
  const hostile = new Proxy(base, { ownKeys() { throw new Error("proxy trap"); } });
  assert.throws(() => createPlatformConfigChange(hostile), /safely inspected/);
  const approval = new Proxy({
    changeId: "change-1", requesterId: "admin-1", approverId: "admin-2",
    approvedAt: "2026-12-01T11:00:00Z", authorizationReference: "grant-1", auditReference: "audit-1"
  }, { getPrototypeOf() { throw new Error("proxy trap"); } });
  assert.throws(() => createPlatformConfigApproval(approval), /safely inspected/);
});


test("accepts canonical UTC timestamps with an explicit zero-millisecond component", () => {
  const change = createPlatformConfigChange({ ...base, requestedAt: "2026-12-01T10:00:00.000Z" });
  assert.equal(change.requestedAt, "2026-12-01T10:00:00.000Z");
  const approval = createPlatformConfigApproval({
    changeId: "change-1", requesterId: "admin-1", approverId: "admin-2",
    approvedAt: "2026-12-01T11:00:00.000Z", authorizationReference: "grant-1", auditReference: "audit-1"
  });
  assert.equal(approval.approvedAt, "2026-12-01T11:00:00.000Z");
  const change = createPlatformConfigChange({ ...base, requestedAt: "2026-12-01T10:00:00.000Z" });
  const approval = createPlatformConfigApproval({
    changeId: "change-1", requesterId: "admin-1", approverId: "admin-2",
    approvedAt: "2026-12-01T11:00:00.000Z", authorizationReference: "grant-1", auditReference: "audit-1"
  });
  const sync = createPlatformConfigSyncIntent({
    changeId: "change-1", revision: 1, target: "preview", provider: "vercel",
    idempotencyKey: "sync-1", requestedAt: "2026-12-01T12:00:00.000Z"
  }, change, approval);
  assert.equal(sync.requestedAt, "2026-12-01T12:00:00.000Z");
});
