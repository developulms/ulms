const test = require("node:test");
const assert = require("node:assert/strict");
const { defineSecretReferencePolicy, evaluateSecretReferenceAccess } =
  require("../dist/platform-admin/secret-reference-policy");

const valid = {
  reference: "secret://integrations/payments/client-secret",
  secretId: "payments.client",
  secretClass: "oauth-client-secret",
  tenantId: "tenant.north",
  ownerService: "payments.adapter",
  allowedConsumers: ["payments.adapter", "payments.worker"],
  lifecycle: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  rotatedAt: "2026-12-01T00:00:00.000Z",
  rotationIntervalDays: 90,
  nextRotationAt: "2027-03-01T00:00:00.000Z",
  version: 4
};

test("defines immutable secret metadata without accepting secret material", () => {
  const policy = defineSecretReferencePolicy(valid);
  assert.equal(policy.schemaVersion, 1);
  assert.equal(Object.isFrozen(policy), true);
  assert.equal(Object.isFrozen(policy.scope), true);
  assert.equal(Object.isFrozen(policy.allowedConsumers), true);
  assert.equal("value" in policy, false);
  assert.throws(() => defineSecretReferencePolicy({ ...valid, value: "actual-secret" }), TypeError);
});

test("rejects unsafe references, invalid scope and excessive rotation windows", () => {
  for (const reference of ["plain-text-secret", "secret://../escape", "https://vault.example/secret"]) {
    assert.throws(() => defineSecretReferencePolicy({ ...valid, reference }), TypeError);
  }
  assert.throws(() => defineSecretReferencePolicy({ ...valid, tenantId: "*" }), TypeError);
  assert.throws(() => defineSecretReferencePolicy({ ...valid, rotationIntervalDays: 999 }), TypeError);
  assert.throws(() => defineSecretReferencePolicy({ ...valid, allowedConsumers: ["other.service"] }), TypeError);
});

test("allows only explicitly listed service consumers within the tenant scope", () => {
  const policy = defineSecretReferencePolicy(valid);
  assert.equal(evaluateSecretReferenceAccess({
    policy, consumerService: "payments.worker", tenantId: "tenant.north",
    now: "2027-01-01T00:00:00.000Z"
  }).allowed, true);
  assert.equal(evaluateSecretReferenceAccess({
    policy, consumerService: "unknown.service", tenantId: "tenant.north",
    now: "2027-01-01T00:00:00.000Z"
  }).reason, "CONSUMER_NOT_ALLOWED");
  assert.equal(evaluateSecretReferenceAccess({
    policy, consumerService: "payments.worker", tenantId: "tenant.south",
    now: "2027-01-01T00:00:00.000Z"
  }).reason, "TENANT_SCOPE_MISMATCH");
});

test("denies inactive and rotation-due references", () => {
  const inactive = defineSecretReferencePolicy({ ...valid, lifecycle: "revoked" });
  assert.equal(evaluateSecretReferenceAccess({
    policy: inactive, consumerService: "payments.worker", tenantId: "tenant.north",
    now: "2027-01-01T00:00:00.000Z"
  }).reason, "SECRET_NOT_ACTIVE");
  const policy = defineSecretReferencePolicy(valid);
  assert.equal(evaluateSecretReferenceAccess({
    policy, consumerService: "payments.worker", tenantId: "tenant.north",
    now: "2027-03-01T00:00:00.000Z"
  }).reason, "ROTATION_DUE");
});
