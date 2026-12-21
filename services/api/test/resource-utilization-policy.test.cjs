const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateResourceUtilization } = require("../dist/platform-admin/resource-utilization-policy");

const now = new Date("2026-12-21T12:00:00.000Z");
const base = {
  observation: {
    resourceId: "api-pool",
    resourceType: "compute",
    sourceMetricId: "cpu-usage",
    unit: "millicores",
    capacity: 4000,
    used: 2400,
    windowStart: "2026-12-21T11:45:00.000Z",
    windowEnd: "2026-12-21T11:55:00.000Z",
    observedAt: "2026-12-21T11:56:00.000Z",
    sampleCount: 100
  },
  thresholds: { warningUtilization: 0.75, criticalUtilization: 0.9, minimumSamples: 20 }
};

test("evaluates source-attributed utilization and returns immutable headroom", () => {
  const result = evaluateResourceUtilization(base, now);
  assert.equal(result.status, "healthy");
  assert.equal(result.reason, "WITHIN_CAPACITY");
  assert.equal(result.utilization, 0.6);
  assert.equal(result.headroom, 1600);
  assert.equal(result.sourceMetricId, "cpu-usage");
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.thresholds), true);
});

test("classifies warning, critical and over-capacity observations", () => {
  assert.equal(evaluateResourceUtilization({
    ...base, observation: { ...base.observation, used: 3200 }
  }, now).status, "warning");
  const critical = evaluateResourceUtilization({
    ...base, observation: { ...base.observation, used: 3600 }
  }, now);
  assert.equal(critical.status, "critical");
  assert.equal(critical.reason, "CAPACITY_EXHAUSTED");
  const over = evaluateResourceUtilization({
    ...base, observation: { ...base.observation, used: 4200 }
  }, now);
  assert.equal(over.status, "critical");
  assert.equal(over.headroom, -200);
});

test("does not claim healthy for stale telemetry or insufficient samples", () => {
  assert.equal(evaluateResourceUtilization({
    ...base, observation: { ...base.observation, windowStart: "2026-12-21T11:20:00.000Z", windowEnd: "2026-12-21T11:30:00.000Z", observedAt: "2026-12-21T11:40:00.000Z" }
  }, now).reason, "TELEMETRY_STALE");
  assert.equal(evaluateResourceUtilization({
    ...base, observation: { ...base.observation, sampleCount: 2 }
  }, now).reason, "INSUFFICIENT_SAMPLE_SIZE");
});

test("supports resource-specific units without accepting mismatched units", () => {
  const memory = evaluateResourceUtilization({
    ...base, observation: { ...base.observation, resourceType: "memory", unit: "bytes", capacity: 8_000_000, used: 4_000_000 }
  }, now);
  assert.equal(memory.status, "healthy");
  assert.throws(() => evaluateResourceUtilization({
    ...base, observation: { ...base.observation, resourceType: "memory", unit: "millicores" }
  }, now), TypeError);
});

test("rejects malformed identities, counters, windows and non-finite quantities", () => {
  assert.throws(() => evaluateResourceUtilization({
    ...base, observation: { ...base.observation, resourceId: "bad id" }
  }, now), TypeError);
  assert.throws(() => evaluateResourceUtilization({
    ...base, observation: { ...base.observation, capacity: 0 }
  }, now), TypeError);
  assert.throws(() => evaluateResourceUtilization({
    ...base, observation: { ...base.observation, used: Infinity }
  }, now), TypeError);
  assert.throws(() => evaluateResourceUtilization({
    ...base, observation: { ...base.observation, windowEnd: "2026-12-21T11:45:00.000Z" }
  }, now), TypeError);
});

test("rejects invalid threshold ordering and unbounded freshness settings", () => {
  assert.throws(() => evaluateResourceUtilization({
    ...base, thresholds: { ...base.thresholds, criticalUtilization: 0.7 }
  }, now), TypeError);
  assert.throws(() => evaluateResourceUtilization({ ...base, freshnessSeconds: 1 }, now), TypeError);
});
