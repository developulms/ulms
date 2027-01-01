const test = require("node:test");
const assert = require("node:assert/strict");
const { AgentModelStatusController } = require("../dist/agent/agent-model-status.controller");

test("agent model status exposes configuration and process-local circuit state without secrets", () => {
  const gateway = {
    isConfigured: true,
    circuitStatus: { state: "open", consecutiveFailures: 3, retryAfterMs: 12000 }
  };
  const controller = new AgentModelStatusController(gateway);
  assert.deepEqual(controller.status(), {
    configured: true,
    configurationState: "configured",
    circuit: { state: "open", consecutiveFailures: 3, retryAfterMs: 12000 }
  });
  assert.equal("apiKey" in controller.status(), false);
});

test("agent model status distinguishes an intentionally unconfigured provider", () => {
  const controller = new AgentModelStatusController({
    isConfigured: false,
    circuitStatus: { state: "closed", consecutiveFailures: 0, retryAfterMs: 0 }
  });
  assert.deepEqual(controller.status(), {
    configured: false,
    configurationState: "unconfigured",
    circuit: { state: "closed", consecutiveFailures: 0, retryAfterMs: 0 }
  });
});

test("invalid provider configuration returns a safe status instead of leaking exception details", () => {
  const controller = new AgentModelStatusController({
    get isConfigured() { throw new Error("provider-api-key-super-secret"); },
    circuitStatus: { state: "closed", consecutiveFailures: 0, retryAfterMs: 0 }
  });
  const result = controller.status();
  assert.deepEqual(result, {
    configured: false,
    configurationState: "invalid",
    circuit: { state: "closed", consecutiveFailures: 0, retryAfterMs: 0 }
  });
  assert.equal(JSON.stringify(result).includes("provider-api-key-super-secret"), false);
});
