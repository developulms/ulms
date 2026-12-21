const test = require("node:test");
const assert = require("node:assert/strict");
const { defineHealthAlertRule, evaluateHealthAlert } = require("../dist/health/health-alert-policy");

const rule = {
  ruleId: "api.error-rate",
  metric: "request_error_rate",
  comparator: "greater_than_or_equal",
  threshold: 0.05,
  severity: "critical",
  forDurationMs: 60000,
  enabled: true
};
const sample = {
  metric: "request_error_rate",
  service: "ulms-api",
  dependency: "mongodb",
  value: 0.08,
  observedAt: "2026-12-21T04:20:00.000Z",
  breachStartedAt: "2026-12-21T04:18:00.000Z"
};

test("defines immutable, bounded health alert rules", () => {
  const defined = defineHealthAlertRule(rule);
  assert.equal(defined.schemaVersion, 1);
  assert.equal(Object.isFrozen(defined), true);
  assert.throws(() => defineHealthAlertRule({ ...rule, threshold: Infinity }), TypeError);
  assert.throws(() => defineHealthAlertRule({ ...rule, threshold: 1.1 }), TypeError);
  assert.throws(() => defineHealthAlertRule({ ...rule, metric: "tenant_private_metric" }), TypeError);
  assert.throws(() => defineHealthAlertRule({ ...rule, enabled: undefined }), TypeError);
  assert.throws(() => defineHealthAlertRule({ ...rule, tenantId: "tenant-1" }), TypeError);
});

test("keeps a breach pending until its configured duration elapses", () => {
  const result = evaluateHealthAlert(rule, sample);
  assert.equal(result.state, "firing");
  assert.equal(result.fingerprint, "api.error-rate:ulms-api:mongodb");
  assert.equal(result.severity, "critical");
});

test("returns pending before the duration threshold and resolves after recovery", () => {
  const pending = evaluateHealthAlert(rule, {
    ...sample,
    observedAt: "2026-12-21T04:18:30.000Z"
  });
  assert.equal(pending.state, "pending");
  const resolved = evaluateHealthAlert(rule, { ...sample, value: 0.01 });
  assert.equal(resolved.state, "resolved");
});

test("disabled rules never fire", () => {
  const result = evaluateHealthAlert({ ...rule, enabled: false }, sample);
  assert.equal(result.state, "resolved");
});

test("rejects mismatched, unsafe or temporally invalid metric samples", () => {
  assert.throws(() => evaluateHealthAlert(rule, { ...sample, metric: "outbox_backlog_count" }), TypeError);
  assert.throws(() => evaluateHealthAlert(rule, { ...sample, service: "../api" }), TypeError);
  assert.throws(() => evaluateHealthAlert(rule, { ...sample, tenantId: "tenant-1" }), TypeError);
  assert.throws(() => evaluateHealthAlert(rule, {
    ...sample,
    observedAt: "2026-12-21T04:20:00.000Z",
    breachStartedAt: "2026-12-21T04:21:00.000Z"
  }), TypeError);
});
