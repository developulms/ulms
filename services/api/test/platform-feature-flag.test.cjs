const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizePlatformFeatureFlag, PlatformFeatureFlagService } = require("../dist/platform-admin/platform-feature-flag.service");
const valid = { enabled: true, rolloutPercentage: 100, description: "New assessment workflow" };

test("feature flags validate bounded rollout policy", () => {
  assert.deepEqual(normalizePlatformFeatureFlag(valid), valid);
  for (const value of [null, [], { ...valid, extra: true }, { ...valid, enabled: "yes" }, { ...valid, rolloutPercentage: -1 }, { ...valid, rolloutPercentage: 101 }, { ...valid, rolloutPercentage: 25.5 }, { ...valid, description: " " }, { enabled: true, rolloutPercentage: 50 }]) assert.throws(() => normalizePlatformFeatureFlag(value));
});

test("feature flag publication delegates privilege, versioning and audit to configuration registry", async () => {
  const calls = [];
  const registry = { publish: async (input) => { calls.push(input); return { scope: input.scope, tenantId: input.tenantId, version: 2, createdAt: "2026-12-20T00:00:00.000Z" }; } };
  const service = new PlatformFeatureFlagService(registry);
  const result = await service.publish({ principal: { subjectId: "admin-1" }, scope: "tenant", tenantId: "north-campus", flagKey: "assessment.new-flow", value: valid, reason: "Approved staged rollout" });
  assert.equal(result.version, 2);
  assert.equal(calls[0].key, "features.assessment.new-flow");
  assert.equal(calls[0].scope, "tenant");
  assert.equal(calls[0].value.rolloutPercentage, 100);
});

test("feature flag evaluation prefers tenant override and uses stable deterministic rollout buckets", async () => {
  const reads = [];
  const registry = { readCurrent: async (input) => { reads.push(input); return input.scope === "tenant" ? { value: valid } : { value: { enabled: false, rolloutPercentage: 0, description: "Platform default" } }; } };
  const service = new PlatformFeatureFlagService(registry);
  const input = { principal: { subjectId: "admin-1" }, flagKey: "assessment.new-flow", tenantId: "north-campus", subjectId: "student-42" };
  const first = await service.evaluate(input);
  const second = await service.evaluate(input);
  assert.equal(first.enabled, true);
  assert.equal(first.source, "tenant");
  assert.equal(first.bucket, second.bucket);
  assert.equal(reads[0].scope, "tenant");
});

test("feature flag evaluation falls back to platform default when no tenant override exists", async () => {
  const reads = [];
  const registry = { readCurrent: async (input) => { reads.push(input); return input.scope === "tenant" ? null : { value: valid }; } };
  const service = new PlatformFeatureFlagService(registry);
  const result = await service.evaluate({ principal: { subjectId: "admin-1" }, flagKey: "assessment.new-flow", tenantId: "north-campus", subjectId: "student-42" });
  assert.equal(result.enabled, true);
  assert.equal(result.source, "platform");
  assert.deepEqual(reads.map(read => read.scope), ["tenant", "platform"]);
});
