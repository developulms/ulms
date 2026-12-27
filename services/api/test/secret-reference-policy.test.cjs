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


test("rejects proxy-backed policy and access requests before reflection traps execute", () => {
  let invoked = false;
  const hostilePolicy = new Proxy(valid, {
    ownKeys() { invoked = true; throw new Error("policy reflection trap"); },
    get() { invoked = true; throw new Error("policy getter trap"); }
  });
  assert.throws(() => defineSecretReferencePolicy(hostilePolicy), TypeError);
  const policy = defineSecretReferencePolicy(valid);
  const hostileRequest = new Proxy({
    policy, consumerService: "payments.worker", tenantId: "tenant.north",
    now: "2027-01-01T00:00:00.000Z"
  }, {
    ownKeys() { invoked = true; throw new Error("request reflection trap"); }
  });
  assert.equal(evaluateSecretReferenceAccess(hostileRequest).reason, "INVALID_REQUEST");
  const hostileNestedPolicy = new Proxy(policy, {
    get() { invoked = true; throw new Error("nested policy getter trap"); },
    ownKeys() { invoked = true; throw new Error("nested policy reflection trap"); }
  });
  assert.equal(evaluateSecretReferenceAccess({
    policy: hostileNestedPolicy, consumerService: "payments.worker", tenantId: "tenant.north",
    now: "2027-01-01T00:00:00.000Z"
  }).reason, "INVALID_REQUEST");
  assert.equal(invoked, false);
});

test("rejects accessor-backed policy fields and consumer lists without invoking getters", () => {
  let invoked = false;
  const accessorPolicy = { ...valid };
  Object.defineProperty(accessorPolicy, "reference", {
    enumerable: true, get() { invoked = true; throw new Error("secret reference getter"); }
  });
  assert.throws(() => defineSecretReferencePolicy(accessorPolicy), TypeError);

  const accessorConsumers = ["payments.adapter", "payments.worker"];
  Object.defineProperty(accessorConsumers, "1", {
    enumerable: true, configurable: true,
    get() { invoked = true; throw new Error("consumer getter"); }
  });
  assert.throws(() => defineSecretReferencePolicy({ ...valid, allowedConsumers: accessorConsumers }), TypeError);

  const accessorRequest = {
    policy: defineSecretReferencePolicy(valid),
    tenantId: "tenant.north",
    now: "2027-01-01T00:00:00.000Z"
  };
  Object.defineProperty(accessorRequest, "consumerService", {
    enumerable: true, get() { invoked = true; throw new Error("consumer service getter"); }
  });
  assert.equal(evaluateSecretReferenceAccess(accessorRequest).reason, "INVALID_REQUEST");
  assert.equal(invoked, false);
});

test("rejects symbol, hidden, sparse and oversized secret consumer allowlists", () => {
  const symbolConsumers = ["payments.adapter", "payments.worker"];
  symbolConsumers[Symbol("extra")] = "unexpected";
  const hiddenConsumers = ["payments.adapter", "payments.worker"];
  Object.defineProperty(hiddenConsumers, "extra", { value: "hidden", enumerable: false });
  const sparseConsumers = [];
  sparseConsumers.length = 2;
  sparseConsumers[0] = "payments.adapter";
  for (const allowedConsumers of [
    symbolConsumers, hiddenConsumers, sparseConsumers,
    Array.from({ length: 33 }, (_, index) => index === 0 ? "payments.adapter" : "payments.worker")
  ]) {
    assert.throws(() => defineSecretReferencePolicy({ ...valid, allowedConsumers }), TypeError);
  }
});
