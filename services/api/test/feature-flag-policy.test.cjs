const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateFeatureFlag, validateFeatureFlagDefinition } = require("../dist/platform/feature-flags/feature-flag-policy");

const context = (overrides = {}) => ({
  tenantId: "tenant-a", subjectId: "user-1", environment: "production",
  now: new Date("2026-12-20T12:00:00.000Z"), ...overrides
});
const flag = (overrides = {}) => ({
  key: "learning.new-player", scope: "tenant", tenantId: "tenant-a", enabled: true,
  rolloutBasisPoints: 10000, environments: ["production"], revision: 3, ...overrides
});

test("enables a fully rolled out flag for its owning tenant and allowed environment", () => {
  assert.deepEqual(evaluateFeatureFlag(flag(), context()), {
    key: "learning.new-player", enabled: true, reason: "enabled", revision: 3
  });
});

test("tenant flags fail closed for a different tenant", () => {
  assert.equal(evaluateFeatureFlag(flag(), context({ tenantId: "tenant-b" })).reason, "scope-mismatch");
});

test("platform flags apply across tenants but never accept a tenant owner", () => {
  const definition = flag({ scope: "platform", tenantId: null });
  assert.equal(evaluateFeatureFlag(definition, context({ tenantId: "tenant-b" })).enabled, true);
  assert.throws(() => validateFeatureFlagDefinition(flag({ scope: "platform", tenantId: "tenant-a" })), /must not carry/);
});

test("disabled, environment and time-window policies are enforced", () => {
  assert.equal(evaluateFeatureFlag(flag({ enabled: false }), context()).reason, "disabled");
  assert.equal(evaluateFeatureFlag(flag({ environments: ["preview"] }), context()).reason, "environment-mismatch");
  assert.equal(evaluateFeatureFlag(flag({ startsAt: "2026-12-21T00:00:00.000Z" }), context()).reason, "not-started");
  assert.equal(evaluateFeatureFlag(flag({ endsAt: "2026-12-20T12:00:00.000Z" }), context()).reason, "expired");
});

test("percentage rollout is deterministic per tenant and subject", () => {
  const definition = flag({ rolloutBasisPoints: 4500 });
  const first = evaluateFeatureFlag(definition, context());
  const second = evaluateFeatureFlag(definition, context());
  assert.deepEqual(first, second);
  assert.ok(["enabled", "outside-rollout"].includes(first.reason));
  assert.equal(evaluateFeatureFlag(flag({ rolloutBasisPoints: 0 }), context()).enabled, false);
});

test("validates exact key, scope, rollout, environment, revision and canonical dates", () => {
  for (const bad of [
    flag({ key: "../admin" }),
    flag({ tenantId: null }),
    flag({ rolloutBasisPoints: 10001 }),
    flag({ rolloutBasisPoints: 1.5 }),
    flag({ environments: [] }),
    flag({ environments: ["production", "production"] }),
    flag({ revision: 0 }),
    flag({ startsAt: "2026-12-20" }),
    flag({ startsAt: "2026-12-22T00:00:00.000Z", endsAt: "2026-12-21T00:00:00.000Z" })
  ]) assert.throws(() => validateFeatureFlagDefinition(bad));
});

test("requires explicit verified evaluation context and rejects malformed identifiers", () => {
  assert.throws(() => evaluateFeatureFlag(flag(), context({ tenantId: "../tenant" })), /verified tenant/);
  assert.throws(() => evaluateFeatureFlag(flag(), context({ now: new Date("invalid") })), /valid time context/);
});
