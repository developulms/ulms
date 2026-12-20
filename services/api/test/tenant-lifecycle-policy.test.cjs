const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeTenantLifecycleRecord, transitionTenantLifecycle } =
  require("../dist/platform/tenant-lifecycle-policy");

test("normalizes immutable tenant lifecycle records", () => {
  const record = normalizeTenantLifecycleRecord({ tenantId: "university-01", state: "provisioning", version: 1 });
  assert.equal(record.state, "provisioning");
  assert.equal(Object.isFrozen(record), true);
});

test("supports the explicit provisioning, activation, suspension and retirement paths", () => {
  let state = { tenantId: "university-01", state: "provisioning", version: 1 };
  state = transitionTenantLifecycle(state, "active", 1);
  assert.deepEqual(state, { tenantId: "university-01", state: "active", version: 2 });
  state = transitionTenantLifecycle(state, "suspended", 2);
  state = transitionTenantLifecycle(state, "active", 3);
  state = transitionTenantLifecycle(state, "retiring", 4);
  state = transitionTenantLifecycle(state, "retired", 5);
  assert.equal(state.state, "retired");
  assert.equal(state.version, 6);
});

test("supports failed provisioning retry and retiring rollback", () => {
  let state = { tenantId: "tenant-02", state: "provisioning", version: 1 };
  state = transitionTenantLifecycle(state, "provisioning_failed", 1);
  state = transitionTenantLifecycle(state, "provisioning", 2);
  state = transitionTenantLifecycle(state, "active", 3);
  state = transitionTenantLifecycle(state, "retiring", 4);
  state = transitionTenantLifecycle(state, "active", 5);
  assert.equal(state.state, "active");
});

test("rejects illegal transitions, stale versions and terminal resurrection", () => {
  assert.throws(() => transitionTenantLifecycle(
    { tenantId: "tenant-03", state: "active", version: 4 }, "provisioning", 4
  ), /not permitted/);
  assert.throws(() => transitionTenantLifecycle(
    { tenantId: "tenant-03", state: "active", version: 4 }, "suspended", 3
  ), /version conflict/);
  assert.throws(() => transitionTenantLifecycle(
    { tenantId: "tenant-03", state: "retired", version: 8 }, "active", 8
  ), /not permitted/);
});

test("rejects malformed identifiers, states, versions and extra fields", () => {
  assert.throws(() => normalizeTenantLifecycleRecord(null), /must be an object/);
  assert.throws(() => normalizeTenantLifecycleRecord({ tenantId: "../x", state: "active", version: 1 }), /identifier/);
  assert.throws(() => normalizeTenantLifecycleRecord({ tenantId: "tenant-04", state: "unknown", version: 1 }), /unsupported/);
  assert.throws(() => normalizeTenantLifecycleRecord({ tenantId: "tenant-04", state: "active", version: 0 }), /positive safe integer/);
  assert.throws(() => normalizeTenantLifecycleRecord({ tenantId: "tenant-04", state: "active", version: 1, deleted: true }), /Unsupported/);
});
