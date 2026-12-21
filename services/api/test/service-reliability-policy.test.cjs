const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateServiceReliability } = require("../dist/platform-admin/service-reliability-policy");

const now = new Date("2026-12-21T12:00:00.000Z");
const base = {
  observation: {
    serviceId: "academic-api",
    windowStart: "2026-12-21T11:45:00.000Z",
    windowEnd: "2026-12-21T11:55:00.000Z",
    observedAt: "2026-12-21T11:56:00.000Z",
    requestCount: 1000,
    successfulRequests: 999,
    failedRequests: 1,
    p95LatencyMs: 180
  },
  slo: { minimumAvailability: 0.99, maximumErrorRate: 0.01, maximumP95LatencyMs: 500 },
  minimumSamples: 100
};

test("evaluates healthy service telemetry against explicit SLO thresholds", () => {
  const result = evaluateServiceReliability(base, now);
  assert.equal(result.status, "healthy");
  assert.equal(result.reason, "WITHIN_DEFINED_SLO");
  assert.equal(result.availability, 0.999);
  assert.equal(result.errorRate, 0.001);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.slo), true);
});

test("marks breached availability, error-rate or latency objectives degraded", () => {
  assert.equal(evaluateServiceReliability({
    ...base, observation: { ...base.observation, successfulRequests: 980, failedRequests: 20 }
  }, now).status, "degraded");
  assert.equal(evaluateServiceReliability({
    ...base, observation: { ...base.observation, p95LatencyMs: 900 }
  }, now).status, "degraded");
});

test("does not claim healthy when telemetry is stale or sample size is insufficient", () => {
  assert.equal(evaluateServiceReliability({
    ...base, observation: { ...base.observation, windowStart: "2026-12-21T11:25:00.000Z", observedAt: "2026-12-21T11:40:00.000Z", windowEnd: "2026-12-21T11:39:00.000Z" }
  }, now).status, "unknown");
  assert.equal(evaluateServiceReliability({ ...base, minimumSamples: 2000 }, now).reason, "INSUFFICIENT_SAMPLE_SIZE");
});

test("rejects invalid service identifiers and observations whose request outcomes do not reconcile", () => {
  assert.throws(() => evaluateServiceReliability({ ...base, observation: { ...base.observation, serviceId: 123 } }, now), TypeError);
  assert.throws(() => evaluateServiceReliability({
    ...base, observation: { ...base.observation, failedRequests: 2 }
  }, now), TypeError);
});

test("rejects invalid time windows, excessive future timestamps and noncanonical dates", () => {
  assert.throws(() => evaluateServiceReliability({
    ...base, observation: { ...base.observation, windowEnd: "2026-12-21T11:46:00.000Z" }
  }, now), TypeError);
  assert.throws(() => evaluateServiceReliability({
    ...base, observation: { ...base.observation, observedAt: "2026-12-21T13:00:00.000Z" }
  }, now), TypeError);
  assert.throws(() => evaluateServiceReliability({
    ...base, observation: { ...base.observation, windowStart: "2026-12-21" }
  }, now), TypeError);
});

test("rejects unbounded counts, invalid SLOs and unsafe latency values", () => {
  assert.throws(() => evaluateServiceReliability({
    ...base, observation: { ...base.observation, requestCount: 0, successfulRequests: 0, failedRequests: 0 }
  }, now), TypeError);
  assert.throws(() => evaluateServiceReliability({
    ...base, slo: { ...base.slo, minimumAvailability: 0.5 }
  }, now), TypeError);
  assert.throws(() => evaluateServiceReliability({
    ...base, observation: { ...base.observation, p95LatencyMs: Infinity }
  }, now), TypeError);
});

test("enforces a bounded, valid freshness configuration", () => {
  assert.throws(() => evaluateServiceReliability({ ...base, freshnessSeconds: 1 }, now), TypeError);
  assert.throws(() => evaluateServiceReliability({ ...base, freshnessSeconds: 100_000 }, now), TypeError);
});

test("never treats a no-traffic observation as evidence of availability", () => {
  assert.throws(() => evaluateServiceReliability({
    ...base, observation: { ...base.observation, requestCount: 0, successfulRequests: 0, failedRequests: 0 }
  }, now), TypeError);
});
