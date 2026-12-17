const test = require("node:test");
const assert = require("node:assert/strict");
const { ServiceUnavailableException } = require("@nestjs/common");
const { AgentModelGateway } = require("../dist/agent/agent-model-gateway.service");

const request = { messages: [{ role: "user", content: "Hello." }] };
const result = { content: "Hello back.", model: "test-model" };

async function withEnvironment(values, operation) {
  const previous = new Map();
  const settings = { ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD: 3, ULMS_AGENT_CIRCUIT_RESET_TIMEOUT_MS: 30000, ...values };
  for (const [key, value] of Object.entries(settings)) {
    previous.set(key, process.env[key]);
    process.env[key] = String(value);
  }
  try {
    return await operation();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function provider(overrides = {}) {
  return {
    isConfigured: () => true,
    async generate() { return result; },
    ...overrides
  };
}

test("model gateway keeps the provider circuit closed after successful calls", async () => {
  await withEnvironment({}, async () => {
    const gateway = new AgentModelGateway(provider());
    assert.equal(gateway.isConfigured, true);
    assert.deepEqual(await gateway.generate(request), result);
    assert.deepEqual(gateway.circuitStatus, { state: "closed", consecutiveFailures: 0, retryAfterMs: 0 });
  });
});

test("model gateway opens after consecutive provider failures and rejects calls while open", async () => {
  await withEnvironment({
    ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD: 2,
    ULMS_AGENT_CIRCUIT_RESET_TIMEOUT_MS: 5000
  }, async () => {
    let calls = 0;
    const gateway = new AgentModelGateway(provider({
      async generate() {
        calls += 1;
        throw new ServiceUnavailableException("provider unavailable");
      }
    }));
    await assert.rejects(gateway.generate(request), ServiceUnavailableException);
    await assert.rejects(gateway.generate(request), ServiceUnavailableException);
    assert.equal(gateway.circuitStatus.state, "open");
    assert.equal(gateway.circuitStatus.consecutiveFailures, 2);
    await assert.rejects(gateway.generate(request), /temporarily unavailable/);
    assert.equal(calls, 2);
  });
});

test("model gateway permits only one half-open probe and closes after recovery", async () => {
  await withEnvironment({
    ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD: 1,
    ULMS_AGENT_CIRCUIT_RESET_TIMEOUT_MS: 1000
  }, async () => {
    const originalNow = Date.now;
    let now = 1000;
    Date.now = () => now;
    let calls = 0;
    let releaseProbe;
    const gateway = new AgentModelGateway(provider({
      async generate() {
        calls += 1;
        if (calls === 1) throw new ServiceUnavailableException("provider unavailable");
        return new Promise(resolve => { releaseProbe = resolve; });
      }
    }));
    try {
      await assert.rejects(gateway.generate(request), ServiceUnavailableException);
      assert.equal(gateway.circuitStatus.state, "open");
      now += 1000;
      const probe = gateway.generate(request);
      await Promise.resolve();
      assert.equal(gateway.circuitStatus.state, "half-open");
      await assert.rejects(gateway.generate(request), /temporarily unavailable/);
      releaseProbe(result);
      assert.deepEqual(await probe, result);
      assert.deepEqual(gateway.circuitStatus, { state: "closed", consecutiveFailures: 0, retryAfterMs: 0 });
      assert.equal(calls, 2);
    } finally {
      Date.now = originalNow;
    }
  });
});

test("model gateway does not count caller cancellation or stream checkpoint failures as provider failures", async () => {
  await withEnvironment({ ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD: 1 }, async () => {
    const controller = new AbortController();
    controller.abort();
    const cancelled = new AgentModelGateway(provider({
      async generate() { throw new ServiceUnavailableException("aborted"); }
    }));
    await assert.rejects(cancelled.generate({ ...request, signal: controller.signal }));
    assert.equal(cancelled.circuitStatus.state, "closed");

    const stream = new AgentModelGateway(provider({
      async generateStream(_request, onDelta) {
        await onDelta("partial");
        return result;
      }
    }));
    await assert.rejects(stream.generateStream(request, async () => {
      throw new Error("checkpoint database write failed");
    }), /checkpoint database write failed/);
    assert.equal(stream.circuitStatus.state, "closed");
  });
});

test("model gateway counts provider stream failures but not downstream delta-handler failures", async () => {
  await withEnvironment({ ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD: 1 }, async () => {
    const gateway = new AgentModelGateway(provider({
      async generateStream() { throw new ServiceUnavailableException("stream provider failed"); }
    }));
    await assert.rejects(gateway.generateStream(request, () => undefined), ServiceUnavailableException);
    assert.equal(gateway.circuitStatus.state, "open");
  });
});

test("model gateway counts raw streaming transport failures", async () => {
  await withEnvironment({ ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD: 1 }, async () => {
    const gateway = new AgentModelGateway(provider({
      async generateStream() { throw new TypeError("stream transport disconnected"); }
    }));
    await assert.rejects(gateway.generateStream(request, () => undefined), /stream transport disconnected/);
    assert.equal(gateway.circuitStatus.state, "open");
  });
});

test("model gateway fallback streaming preserves provider output and delta delivery", async () => {
  await withEnvironment({}, async () => {
    const deltas = [];
    const gateway = new AgentModelGateway(provider());
    const value = await gateway.generateStream(request, delta => { deltas.push(delta); });
    assert.deepEqual(value, result);
    assert.deepEqual(deltas, ["Hello back."]);
    assert.equal(gateway.circuitStatus.state, "closed");
  });
});

test("model gateway rejects invalid circuit configuration at construction", async () => {
  await withEnvironment({ ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD: 0 }, async () => {
    assert.throws(() => new AgentModelGateway(provider()), /ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD/);
  });
});
