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
    circuit: { state: "open", consecutiveFailures: 3, retryAfterMs: 12000 }
  });
  assert.equal("apiKey" in controller.status(), false);
});
