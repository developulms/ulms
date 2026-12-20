const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeFeatureFlagRule, featureFlagCohort, evaluateFeatureFlag } =
  require("../dist/platform/feature-flag-policy");

const tenantRule = {
  key: "learning.new-assessment", scope: "tenant", tenantId: "university-01",
  enabled: true, environment: "production", rolloutPercentage: 100, version: 1
};

test("normalizes immutable tenant and platform rules", () => {
  const tenant = normalizeFeatureFlagRule(tenantRule);
  assert.equal(tenant.tenantId, "university-01");
  assert.equal(Object.isFrozen(tenant), true);
  const platform = normalizeFeatureFlagRule({
    ...tenantRule, scope: "platform", tenantId: undefined
  });
  assert.equal(platform.scope, "platform");
  assert.equal("tenantId" in platform, false);
});

test("rejects tenant scope without tenant id and platform scope with tenant id", () => {
  assert.throws(() => normalizeFeatureFlagRule({ ...tenantRule, tenantId: undefined }), /require a valid tenant/);
  assert.throws(() => normalizeFeatureFlagRule({ ...tenantRule, scope: "platform" }), /must not contain/);
});

test("rejects invalid key, environment, types, rollout and version", () => {
  assert.throws(() => normalizeFeatureFlagRule({ ...tenantRule, key: "../admin" }), /namespaced identifier/);
  assert.throws(() => normalizeFeatureFlagRule({ ...tenantRule, environment: "preview" }), /environment/);
  assert.throws(() => normalizeFeatureFlagRule({ ...tenantRule, enabled: "true" }), /boolean/);
  for (const rolloutPercentage of [-1, 100.1, NaN, Infinity]) {
    assert.throws(() => normalizeFeatureFlagRule({ ...tenantRule, rolloutPercentage }), /between 0 and 100/);
  }
  assert.throws(() => normalizeFeatureFlagRule({ ...tenantRule, version: 0 }), /positive safe integer/);
});

test("cohort assignment is deterministic and bounded", () => {
  const a = featureFlagCohort("learning.new-assessment", "opaque-subject-1");
  assert.equal(a, featureFlagCohort("learning.new-assessment", "opaque-subject-1"));
  assert.ok(a >= 0 && a < 100);
  assert.throws(() => featureFlagCohort("../unsafe", "subject"), /invalid/);
});

test("evaluation respects environment, tenant, enabled state and rollout", () => {
  const rule = normalizeFeatureFlagRule(tenantRule);
  const context = { environment: "production", tenantId: "university-01", subjectId: "user-1" };
  assert.equal(evaluateFeatureFlag(rule, context), true);
  assert.equal(evaluateFeatureFlag(rule, { ...context, tenantId: "another-tenant" }), false);
  assert.equal(evaluateFeatureFlag(rule, { ...context, environment: "staging" }), false);
  assert.equal(evaluateFeatureFlag(normalizeFeatureFlagRule({ ...tenantRule, enabled: false }), context), false);
  assert.equal(evaluateFeatureFlag(normalizeFeatureFlagRule({ ...tenantRule, rolloutPercentage: 0 }), context), false);
});

test("rejects invalid records and missing evaluation subject", () => {
  assert.throws(() => normalizeFeatureFlagRule(null), /must be an object/);
  const rule = normalizeFeatureFlagRule(tenantRule);
  assert.throws(() => evaluateFeatureFlag(rule, { environment: "production", tenantId: "university-01", subjectId: "" }), /subject identifier/);
});
