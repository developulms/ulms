const test = require("node:test");
const assert = require("node:assert/strict");
const { createPlatformHealthSnapshot } = require("../dist/master-admin/platform-health-snapshot-policy");
const base = {
  snapshotId: "snapshot-1", generatedAt: "2026-12-20T12:00:00Z", staleAfterSeconds: 60,
  components: [
    { componentId: "api", serviceName: "API", status: "healthy", checkedAt: "2026-12-20T11:59:30Z", sourceReference: "probe-api" },
    { componentId: "database", serviceName: "Database", status: "degraded", checkedAt: "2026-12-20T11:59:45Z", sourceReference: "probe-db", latencyP95Ms: 120, errorRateBps: 20, availabilityBps: 9990 }
  ]
};
test("creates immutable aggregate platform health snapshot", () => {
  const snapshot = createPlatformHealthSnapshot(base);
  assert.equal(snapshot.overallStatus, "degraded");
  assert.ok(Object.isFrozen(snapshot));
  assert.ok(Object.isFrozen(snapshot.components));
  assert.ok(Object.isFrozen(snapshot.components[0]));
});
test("stale checks become unknown and cannot report healthy", () => {
  const snapshot = createPlatformHealthSnapshot({
    ...base, components: [{ ...base.components[0], checkedAt: "2026-12-20T11:50:00Z" }]
  });
  assert.equal(snapshot.components[0].freshness, "stale");
  assert.equal(snapshot.components[0].effectiveStatus, "unknown");
  assert.equal(snapshot.overallStatus, "unknown");
});
test("unavailable status dominates aggregate health", () => {
  const snapshot = createPlatformHealthSnapshot({
    ...base, components: [
      ...base.components,
      { componentId: "worker", serviceName: "Worker", status: "unavailable", checkedAt: "2026-12-20T11:59:50Z", sourceReference: "probe-worker" }
    ]
  });
  assert.equal(snapshot.overallStatus, "unavailable");
});
test("rejects duplicate IDs, tenant fields and invalid timestamps", () => {
  assert.throws(() => createPlatformHealthSnapshot({
    ...base, components: [base.components[0], { ...base.components[0] }]
  }), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, tenantId: "tenant-1" }), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({
    ...base, components: [{ ...base.components[0], checkedAt: "2026-02-30T12:00:00Z" }]
  }), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({
    ...base, components: [{ ...base.components[0], checkedAt: "2026-12-20T12:01:00Z" }]
  }), TypeError);
});
test("bounds snapshot sizes, staleness and operational metrics", () => {
  assert.throws(() => createPlatformHealthSnapshot({ ...base, staleAfterSeconds: 1 }), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({
    ...base, components: [{ ...base.components[0], errorRateBps: 10001 }]
  }), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({
    ...base, components: [{ ...base.components[0], latencyP95Ms: -1 }]
  }), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [] }), TypeError);
});
