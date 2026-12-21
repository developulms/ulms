const test = require("node:test");
const assert = require("node:assert/strict");
const { defineProviderAdapter } = require("../dist/integrations/provider-adapter-contract");

const valid = {
  adapterId: "campus.identity",
  version: "1.2.0",
  displayName: "Campus identity provider",
  baseUrl: "https://identity.example.test/v1",
  authMode: "oauth2-client-credentials",
  secretReference: "secret://integrations/campus-identity/client",
  capabilities: ["identity:lookup", "identity:provision"],
  tenantIsolation: "tenant-scoped",
  idempotency: { requiredForMutations: true, keyHeader: "x-ulms-idempotency-key" },
  retryPolicy: { maxAttempts: 4, initialDelayMs: 500, maxDelayMs: 30000 }
};

test("defines immutable, versioned provider adapter contract", () => {
  const adapter = defineProviderAdapter(valid);
  assert.equal(adapter.schemaVersion, 1);
  assert.equal(adapter.adapterId, "campus.identity");
  assert.equal(adapter.tenantIsolation, "tenant-scoped");
  assert.equal(adapter.idempotency.requiredForMutations, true);
  assert.equal(Object.isFrozen(adapter), true);
  assert.equal(Object.isFrozen(adapter.capabilities), true);
  assert.equal(Object.isFrozen(adapter.retryPolicy), true);
});

test("rejects unknown fields and malformed identifiers or versions", () => {
  assert.throws(() => defineProviderAdapter({ ...valid, apiKey: "secret-value" }), TypeError);
  assert.throws(() => defineProviderAdapter({ ...valid, adapterId: "../provider" }), TypeError);
  assert.throws(() => defineProviderAdapter({ ...valid, version: "v1" }), TypeError);
});

test("accepts only canonical HTTPS endpoints", () => {
  for (const baseUrl of [
    "http://provider.example.test",
    "https://user:password@provider.example.test",
    "https://provider.example.test?tenant=1",
    "https://provider.example.test#fragment",
    "not-a-url"
  ]) {
    assert.throws(() => defineProviderAdapter({ ...valid, baseUrl }), TypeError);
  }
});

test("requires secret references rather than inline credential material", () => {
  for (const secretReference of [
    "plaintext-secret-value",
    "secret://../escape",
    "secret://",
    "https://vault.example.test/secret"
  ]) {
    assert.throws(() => defineProviderAdapter({ ...valid, secretReference }), TypeError);
  }
});

test("requires unique bounded capabilities and explicit tenant isolation", () => {
  assert.throws(() => defineProviderAdapter({ ...valid, capabilities: [] }), TypeError);
  assert.throws(() => defineProviderAdapter({ ...valid, capabilities: ["identity:lookup", "identity:lookup"] }), TypeError);
  assert.throws(() => defineProviderAdapter({ ...valid, capabilities: ["*"] }), TypeError);
  assert.throws(() => defineProviderAdapter({ ...valid, tenantIsolation: "global" }), TypeError);
});

test("requires idempotency for mutations and bounded retry policy", () => {
  assert.throws(() => defineProviderAdapter({
    ...valid, idempotency: { requiredForMutations: false, keyHeader: "x-ulms-idempotency-key" }
  }), TypeError);
  assert.throws(() => defineProviderAdapter({
    ...valid, retryPolicy: { maxAttempts: 99, initialDelayMs: 500, maxDelayMs: 30000 }
  }), TypeError);
  assert.throws(() => defineProviderAdapter({
    ...valid, retryPolicy: { maxAttempts: 3, initialDelayMs: 30000, maxDelayMs: 1000 }
  }), TypeError);
});
