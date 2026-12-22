const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createPrivacySafeMetricSample,
  validatePrivacySafeMetricBatch
} = require("../dist/observability/privacy-safe-metric-policy");

const now = new Date("2026-12-22T18:00:00.000Z");
const sample = (overrides = {}) => ({
  sampleId: "metric_sample00001",
  sourceReference: "src_source000001",
  serviceId: "ulms-api",
  environment: "production",
  metricName: "ulms.http.server.request.count",
  unit: "count",
  value: 240,
  observedAt: "2026-12-22T17:59:00.000Z",
  windowStart: "2026-12-22T17:58:00.000Z",
  windowEnd: "2026-12-22T17:59:00.000Z",
  dimensions: { method: "GET", statusClass: "2xx", routeGroup: "academic" },
  ...overrides
});

test("creates an immutable metric sample from a registered definition", () => {
  const result = createPrivacySafeMetricSample(sample(), now);
  assert.equal(result.metricName, "ulms.http.server.request.count");
  assert.equal(result.value, 240);
  assert.equal(result.serviceId, "ulms-api");
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.dimensions), true);
});

test("rejects unregistered metrics, service IDs, environments and unit mismatches", () => {
  assert.throws(() => createPrivacySafeMetricSample(sample({ metricName: "student.login.count" }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ serviceId: "student-123" }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ environment: "personal-laptop" }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ unit: "seconds" }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ metricName: "ulms.worker.queue.lag_ms", unit: "milliseconds", dimensions: { queue: "default" } }), now));
});

test("rejects tenant, subject, personal and secret-bearing fields", () => {
  assert.throws(() => createPrivacySafeMetricSample({ ...sample(), tenantId: "tenant-a" }, now));
  assert.throws(() => createPrivacySafeMetricSample({ ...sample(), userId: "user-1" }, now));
  assert.throws(() => createPrivacySafeMetricSample({ ...sample(), authorization: "Bearer secret" }, now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ dimensions: { method: "GET", email: "private@example.invalid" } }), now));
});

test("rejects high-cardinality or unsupported dimension values", () => {
  assert.throws(() => createPrivacySafeMetricSample(sample({ dimensions: { method: "GET", statusClass: "2xx", routeGroup: "/students/123" } }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ dimensions: { method: "TRACE" } }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ dimensions: { queue: "tenant-a-queue" } }), now));
});

test("enforces metric value bounds and recent canonical observation windows", () => {
  assert.throws(() => createPrivacySafeMetricSample(sample({ value: -1 }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ value: 1.5 }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ value: 1e20 }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ observedAt: "2026-12-23T00:00:00.000Z" }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ observedAt: "2026-12-21T00:00:00.000Z" }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ windowEnd: "2026-12-22T17:57:00.000Z" }), now));
  assert.throws(() => createPrivacySafeMetricSample(sample({ windowStart: "2026-12-22T16:00:00.000Z" }), now));
});

test("rejects malformed or accessor-backed objects without invoking getters", () => {
  let invoked = false;
  const accessor = sample();
  Object.defineProperty(accessor, "value", { enumerable: true, get() { invoked = true; return 10; } });
  assert.throws(() => createPrivacySafeMetricSample(accessor, now));
  assert.equal(invoked, false);
  const symbol = { ...sample() };
  Object.defineProperty(symbol, Symbol("hidden"), { value: true });
  assert.throws(() => createPrivacySafeMetricSample(symbol, now));
});

test("validates a homogeneous duplicate-free batch", () => {
  const result = validatePrivacySafeMetricBatch([sample(), sample({ sampleId: "metric_sample00002", metricName: "ulms.http.server.error_rate_bps", unit: "basis_points", value: 120, dimensions: { routeGroup: "academic" } })], now);
  assert.equal(result.sampleCount, 2);
  assert.equal(result.serviceId, "ulms-api");
  assert.equal(Object.isFrozen(result.samples), true);
});

test("rejects duplicate IDs, mixed service/environment and sparse batches", () => {
  assert.throws(() => validatePrivacySafeMetricBatch([sample(), sample()], now));
  assert.throws(() => validatePrivacySafeMetricBatch([sample(), sample({ sampleId: "metric_sample00002", serviceId: "ulms-worker" })], now));
  assert.throws(() => validatePrivacySafeMetricBatch([sample(), sample({ sampleId: "metric_sample00002", environment: "staging" })], now));
  const sparse = []; sparse.length = 1;
  assert.throws(() => validatePrivacySafeMetricBatch(sparse, now));
});
