const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateFinancialOperationsMetric } = require("../dist/platform-admin/financial-operations-policy");

const now = new Date("2026-12-21T12:00:00.000Z");
const base = {
  observation: {
    metric: "overdue_receivable_minor",
    sourceMetricId: "receivables-aging",
    value: 250000,
    unit: "minor_currency_units",
    currency: "EUR",
    windowStart: "2026-12-21T11:40:00.000Z",
    windowEnd: "2026-12-21T11:50:00.000Z",
    observedAt: "2026-12-21T11:55:00.000Z",
    sampleCount: 100
  },
  thresholds: { warning: 200000, critical: 500000, minimumSamples: 20 }
};

test("evaluates source-attributed financial metrics without mutating records", () => {
  const result = evaluateFinancialOperationsMetric(base, now);
  assert.equal(result.status, "warning");
  assert.equal(result.reason, "WARNING_THRESHOLD_EXCEEDED");
  assert.equal(result.value, 250000);
  assert.equal(result.currency, "EUR");
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.thresholds), true);
});

test("classifies critical and healthy values at exact threshold boundaries", () => {
  assert.equal(evaluateFinancialOperationsMetric({
    ...base, observation: { ...base.observation, value: 500000 }
  }, now).status, "critical");
  assert.equal(evaluateFinancialOperationsMetric({
    ...base, observation: { ...base.observation, value: 199999 }
  }, now).status, "healthy");
});

test("supports failed payment rates with bounded ratio thresholds", () => {
  const result = evaluateFinancialOperationsMetric({
    ...base,
    observation: { ...base.observation, metric: "failed_payment_rate", value: 0.08, unit: "ratio", currency: undefined },
    thresholds: { warning: 0.05, critical: 0.1, minimumSamples: 20 }
  }, now);
  assert.equal(result.status, "warning");
  assert.equal(result.unit, "ratio");
  assert.equal("currency" in result, false);
});

test("supports count metrics and rejects mixed currency fields", () => {
  const result = evaluateFinancialOperationsMetric({
    ...base,
    observation: { ...base.observation, metric: "pending_refund_count", value: 12, unit: "count", currency: undefined },
    thresholds: { warning: 10, critical: 20, minimumSamples: 2 }
  }, now);
  assert.equal(result.status, "warning");
  assert.throws(() => evaluateFinancialOperationsMetric({
    ...base, observation: { ...base.observation, metric: "pending_refund_count", unit: "count", value: 12 }
  }, now), TypeError);
});

test("stale or insufficient metrics remain unknown, not healthy", () => {
  const stale = evaluateFinancialOperationsMetric({
    ...base, observation: { ...base.observation, windowStart: "2026-12-21T11:00:00.000Z", windowEnd: "2026-12-21T11:10:00.000Z", observedAt: "2026-12-21T11:15:00.000Z" }
  }, now);
  assert.equal(stale.status, "unknown");
  assert.equal(stale.reason, "METRIC_STALE");
  const sparse = evaluateFinancialOperationsMetric({
    ...base, observation: { ...base.observation, sampleCount: 2 }
  }, now);
  assert.equal(sparse.status, "unknown");
  assert.equal(sparse.reason, "INSUFFICIENT_SAMPLE_SIZE");
});

test("rejects malformed source, units, currency, windows and unsafe amounts", () => {
  for (const observation of [
    { ...base.observation, sourceMetricId: "bad id" },
    { ...base.observation, unit: "ratio" },
    { ...base.observation, currency: "EURO" },
    { ...base.observation, value: Number.MAX_SAFE_INTEGER + 1 },
    { ...base.observation, observedAt: "2026-12-21T11:30:00.000Z" }
  ]) assert.throws(() => evaluateFinancialOperationsMetric({ ...base, observation }, now), TypeError);
});

test("rejects unsupported metric and invalid threshold ordering", () => {
  assert.throws(() => evaluateFinancialOperationsMetric({
    ...base, observation: { ...base.observation, metric: "student_name" }
  }, now), TypeError);
  assert.throws(() => evaluateFinancialOperationsMetric({
    ...base, thresholds: { ...base.thresholds, critical: 100000 }
  }, now), TypeError);
});
