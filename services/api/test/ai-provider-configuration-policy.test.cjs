const test = require("node:test");
const assert = require("node:assert/strict");
const { createAiProviderConfiguration } = require("../dist/agent/ai-provider-configuration-policy");

const now = new Date("2026-12-31T12:00:00.000Z");
const valid = {
  environment: "development",
  provider: "openai-compatible",
  baseUrl: "https://api.example.test/v1/",
  secretReference: "secret://platform/ai/openai-api-key",
  model: "model-v1",
  timeoutMs: 30000,
  maxOutputTokens: 2048,
  actorId: "admin-1",
  requestedAt: "2026-12-31T11:00:00.000Z"
};

test("accepts bounded provider metadata and returns only the secret reference", () => {
  const config = createAiProviderConfiguration(valid, now);
  assert.equal(config.baseUrl, "https://api.example.test/v1");
  assert.equal(config.secretReference, valid.secretReference);
  assert.equal(Object.isFrozen(config), true);
  assert.equal("apiKey" in config, false);
  assert.equal("secret" in config, false);
});

test("rejects plaintext credentials and unsupported fields", () => {
  assert.throws(() => createAiProviderConfiguration({ ...valid, apiKey: "plaintext" }, now), /own data fields/);
  assert.throws(() => createAiProviderConfiguration({ ...valid, secretReference: "actual-secret" }, now), /secret-manager reference/);
});

test("rejects insecure endpoints and embedded URL credentials", () => {
  for (const baseUrl of [
    "http://api.example.test/v1",
    "https://user:pass@api.example.test/v1",
    "https://api.example.test/v1?token=x",
    "https://api.example.test/v1#fragment"
  ]) assert.throws(() => createAiProviderConfiguration({ ...valid, baseUrl }, now));
});

test("requires independent approval for production configuration", () => {
  const production = { ...valid, environment: "production" };
  assert.throws(() => createAiProviderConfiguration(production, now), /independent approval/);
  assert.throws(() => createAiProviderConfiguration({
    ...production, approverId: "admin-1", approvedAt: "2026-12-31T11:30:00.000Z"
  }, now), /independent approval/);
  const approved = createAiProviderConfiguration({
    ...production, approverId: "admin-2", approvedAt: "2026-12-31T11:30:00.000Z"
  }, now);
  assert.equal(approved.approverId, "admin-2");
});

test("rejects malformed secret references, limits and future timestamps", () => {
  for (const secretReference of ["secret://../escape", "secret://platform/../key", "secret://platform//key", "https://vault/key"]) {
    assert.throws(() => createAiProviderConfiguration({ ...valid, secretReference }, now));
  }
  assert.throws(() => createAiProviderConfiguration({ ...valid, timeoutMs: 999 }, now));
  assert.throws(() => createAiProviderConfiguration({ ...valid, maxOutputTokens: 9000 }, now));
  assert.throws(() => createAiProviderConfiguration({
    ...valid, requestedAt: "2027-01-01T00:00:00.000Z"
  }, now));
});

test("rejects accessor-backed input without invoking getters", () => {
  let invoked = false;
  const input = { ...valid };
  Object.defineProperty(input, "model", {
    enumerable: true, get() { invoked = true; return "model"; }
  });
  assert.throws(() => createAiProviderConfiguration(input, now));
  assert.equal(invoked, false);
});
