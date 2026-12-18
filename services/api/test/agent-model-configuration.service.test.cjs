const test = require("node:test");
const assert = require("node:assert/strict");
const { AgentModelConfigurationService } = require("../dist/agent/agent-model-configuration.service");

const KEYS = [
  "ULMS_AGENT_ENABLED",
  "ULMS_AGENT_PROVIDER",
  "ULMS_AGENT_BASE_URL",
  "ULMS_AGENT_API_KEY",
  "ULMS_AGENT_MODEL",
  "ULMS_AGENT_TIMEOUT_MS",
  "ULMS_AGENT_MAX_OUTPUT_TOKENS"
];

function withEnvironment(overrides, operation) {
  const previous = Object.fromEntries(KEYS.map(key => [key, process.env[key]]));
  for (const key of KEYS) delete process.env[key];
  Object.assign(process.env, overrides);
  try {
    return operation();
  } finally {
    for (const key of KEYS) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
}

test("disabled agent remains safely unconfigured without provider settings", () => {
  withEnvironment({}, () => {
    assert.equal(new AgentModelConfigurationService().current, null);
  });
});

test("enabled agent rejects a missing provider instead of silently disabling itself", () => {
  withEnvironment({ ULMS_AGENT_ENABLED: "true" }, () => {
    assert.throws(
      () => new AgentModelConfigurationService().current,
      /requires a valid provider/
    );
    assert.throws(
      () => new AgentModelConfigurationService().onModuleInit(),
      /requires a valid provider/
    );
  });
});

test("enabled agent rejects unsupported providers", () => {
  withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "unsupported"
  }, () => {
    assert.throws(
      () => new AgentModelConfigurationService().current,
      /must be openai-compatible/
    );
  });
});

test("enabled agent requires a valid HTTPS endpoint and credentials", () => {
  withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "http://provider.example/v1",
    ULMS_AGENT_API_KEY: "secret",
    ULMS_AGENT_MODEL: "model"
  }, () => {
    assert.throws(
      () => new AgentModelConfigurationService().current,
      /must use HTTPS/
    );
  });
});

test("enabled agent accepts a complete bounded provider configuration", () => {
  withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example/v1/",
    ULMS_AGENT_API_KEY: "server-secret",
    ULMS_AGENT_MODEL: "model-x"
  }, () => {
    const config = new AgentModelConfigurationService().current;
    assert.deepEqual(config, {
      provider: "openai-compatible",
      baseUrl: "https://provider.example/v1",
      apiKey: "server-secret",
      model: "model-x",
      timeoutMs: 30000,
      maxOutputTokens: 2048
    });
    assert.equal(Object.isFrozen(config), true);
  });
});
