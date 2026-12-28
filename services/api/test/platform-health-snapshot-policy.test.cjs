const test = require("node:test");
const assert = require("node:assert/strict");
const { createPlatformHealthSnapshot } = require("../dist/platform-admin/platform-health-snapshot-policy");
const now = new Date("2026-12-22T12:00:00.000Z");
const base = { snapshotId: "platform-health-1", generatedAt: "2026-12-22T11:59:50.000Z", staleAfterSeconds: 60,
  components: [
    { componentId: "api", serviceName: "ULMS API", status: "healthy", checkedAt: "2026-12-22T11:59:40.000Z", sourceReference: "api-probe", latencyP95Ms: 120, errorRateBps: 5, availabilityBps: 9995 },
    { componentId: "mongodb", serviceName: "MongoDB", status: "degraded", checkedAt: "2026-12-22T11:59:35.000Z", sourceReference: "db-probe", latencyP95Ms: 250 }
  ] };
test("creates an immutable bounded snapshot and reconciles component counts", () => {
  const result = createPlatformHealthSnapshot(base, now);
  assert.equal(result.overallStatus, "degraded");
  assert.deepEqual(result.counts, { total: 2, healthy: 1, degraded: 1, unavailable: 0, unknown: 0 });
  assert.equal(result.components[0].latencyP95Ms, 120);
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.counts) && Object.isFrozen(result.components) && Object.isFrozen(result.components[0]));
});
test("stale component observations become unknown and never report healthy", () => {
  const result = createPlatformHealthSnapshot({ ...base, components: [{ ...base.components[0], checkedAt: "2026-12-22T11:58:00.000Z" }] }, now);
  assert.equal(result.components[0].freshness, "stale"); assert.equal(result.components[0].effectiveStatus, "unknown"); assert.equal(result.overallStatus, "unknown");
});
test("a stale snapshot downgrades every component to unknown", () => {
  const result = createPlatformHealthSnapshot({ ...base, generatedAt: "2026-12-22T11:57:00.000Z", components: [{ ...base.components[0], checkedAt: "2026-12-22T11:56:30.000Z" }] }, now);
  assert.equal(result.snapshotFreshness, "stale"); assert.equal(result.components[0].freshness, "fresh"); assert.equal(result.components[0].effectiveStatus, "unknown"); assert.equal(result.overallStatus, "unknown");
});
test("unavailable status dominates degraded, unknown and healthy components", () => {
  const result = createPlatformHealthSnapshot({ ...base, components: [...base.components,
    { componentId: "worker", serviceName: "Outbox Worker", status: "unavailable", checkedAt: "2026-12-22T11:59:45.000Z", sourceReference: "worker-probe" },
    { componentId: "cache", serviceName: "Cache", status: "unknown", checkedAt: "2026-12-22T11:59:45.000Z", sourceReference: "cache-probe" }] }, now);
  assert.equal(result.overallStatus, "unavailable"); assert.equal(result.counts.unavailable, 1); assert.equal(result.counts.unknown, 1);
});
test("rejects tenant, identity, credential and arbitrary fields at every level", () => {
  assert.throws(() => createPlatformHealthSnapshot({ ...base, tenantId: "tenant-a" }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [{ ...base.components[0], tenantId: "tenant-a" }] }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [{ ...base.components[0], accessToken: "secret" }] }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [{ ...base.components[0], sourceReference: "https://example.test?token=x" }] }, now), TypeError);
});
test("rejects duplicate IDs, invalid statuses, timestamps and metric bounds", () => {
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [base.components[0], { ...base.components[0] }] }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [{ ...base.components[0], status: "online" }] }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [{ ...base.components[0], status: { toString() { throw new Error("must not execute"); } } }] }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [{ ...base.components[0], checkedAt: "2026-02-30T12:00:00.000Z" }] }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [{ ...base.components[0], checkedAt: "2026-12-22T12:00:01.000Z" }] }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [{ ...base.components[0], errorRateBps: 10001 }] }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [{ ...base.components[0], latencyP95Ms: -1 }] }, now), TypeError);
});
test("rejects unsafe, sparse, oversized and future-dated snapshots", () => {
  assert.throws(() => createPlatformHealthSnapshot({ ...base, staleAfterSeconds: 1 }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, generatedAt: "2026-12-22T13:00:00.000Z" }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [] }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: new Array(1) }, now), TypeError);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: Array.from({ length: 101 }, (_, i) => ({ ...base.components[0], componentId: "service-" + i })) }, now), TypeError);
});
test("rejects accessor and symbol-backed fields without invoking accessors", () => {
  let invoked = false; const component = { ...base.components[0] };
  Object.defineProperty(component, "serviceName", { enumerable: true, get() { invoked = true; return "Injected"; } });
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [component] }, now), TypeError);
  assert.equal(invoked, false);
  assert.throws(() => createPlatformHealthSnapshot({ ...base, [Symbol("tenant")]: "tenant-a" }, now), TypeError);
});


test("rejects proxy-backed snapshots and component arrays before invoking traps", () => {
  let invoked = false;
  const proxySnapshot = new Proxy({ ...base }, {
    get() { invoked = true; throw new Error("snapshot get trap must not execute"); },
    ownKeys() { invoked = true; throw new Error("snapshot ownKeys trap must not execute"); }
  });
  assert.throws(() => createPlatformHealthSnapshot(proxySnapshot, now), TypeError);
  assert.equal(invoked, false);

  const proxyComponent = new Proxy({ ...base.components[0] }, {
    getOwnPropertyDescriptor() { invoked = true; throw new Error("component descriptor trap must not execute"); }
  });
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [proxyComponent] }, now), TypeError);
  assert.equal(invoked, false);

  const proxyComponents = new Proxy([...base.components], {
    get() { invoked = true; throw new Error("components get trap must not execute"); }
  });
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: proxyComponents }, now), TypeError);
  assert.equal(invoked, false);
});

test("fails closed on revoked snapshot, component and component-array proxies", () => {
  const snapshot = Proxy.revocable({ ...base }, {});
  snapshot.revoke();
  assert.throws(() => createPlatformHealthSnapshot(snapshot.proxy, now), TypeError);

  const component = Proxy.revocable({ ...base.components[0] }, {});
  component.revoke();
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: [component.proxy] }, now), TypeError);

  const components = Proxy.revocable([...base.components], {});
  components.revoke();
  assert.throws(() => createPlatformHealthSnapshot({ ...base, components: components.proxy }, now), TypeError);
});
