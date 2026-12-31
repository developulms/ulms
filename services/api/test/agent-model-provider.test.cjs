const test = require("node:test");
const assert = require("node:assert/strict");
const { AgentModelConfigurationService } = require("../dist/agent/agent-model-configuration.service");
const { OpenAiCompatibleAgentProvider } = require("../dist/agent/openai-compatible-agent.provider");
const { AgentModelGateway } = require("../dist/agent/agent-model-gateway.service");

const ENV_KEYS = [
  "ULMS_AGENT_ENABLED", "ULMS_AGENT_PROVIDER", "ULMS_AGENT_BASE_URL",
  "ULMS_AGENT_API_KEY", "ULMS_AGENT_MODEL", "ULMS_AGENT_TIMEOUT_MS",
  "ULMS_AGENT_MAX_OUTPUT_TOKENS"
];

async function withEnvironment(values, operation) {
  const previous = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]));
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, values);
  try { return await operation(); }
  finally {
    for (const key of ENV_KEYS) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
}

test("agent provider is disabled by default and exposes no secret material", async () => {
  await withEnvironment({}, () => {
    const configuration = new AgentModelConfigurationService();
    const provider = new OpenAiCompatibleAgentProvider(configuration, async () => {
      throw new Error("fetch must not run while disabled");
    });
    const gateway = new AgentModelGateway(provider);
    assert.equal(gateway.isConfigured, false);
    assert.throws(() => gateway.generate({ messages: [{ role: "user", content: "hello" }] }), /not configured/);
  });
});

test("provider configuration rejects insecure URLs and invalid budgets", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "http://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model"
  }, () => {
    assert.throws(() => new AgentModelConfigurationService().current, /HTTPS/);
  });
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model",
    ULMS_AGENT_TIMEOUT_MS: "999"
  }, () => {
    assert.throws(() => new AgentModelConfigurationService().current, /TIMEOUT/);
  });
});

test("provider sends bounded messages with secret only in authorization header and normalizes usage", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model",
    ULMS_AGENT_MAX_OUTPUT_TOKENS: "256"
  }, async () => {
    let captured;
    const fetcher = async (url, init) => {
      captured = { url, init };
      return new Response(JSON.stringify({
        id: "request-1",
        model: "test-model",
        choices: [{ message: { content: "  Hello from the provider.  " } }],
        usage: { prompt_tokens: 12, completion_tokens: 4, total_tokens: 16 }
      }), { status: 200, headers: { "content-type": "application/json" } });
    };
    const provider = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), fetcher);
    const result = await provider.generate({ idempotencyKey: "message-123", messages: [{ role: "user", content: "hello" }] });
    assert.equal(captured.url, "https://provider.example/v1/chat/completions");
    assert.equal(captured.init.headers.authorization, "Bearer test-secret-key-long-enough");
    assert.equal(captured.init.headers["idempotency-key"], "message-123");
    assert.equal(captured.init.redirect, "error");
    assert.equal(captured.init.credentials, "omit");
    assert.equal(result.content, "Hello from the provider.");
    assert.equal(result.usage.totalTokens, 16);
    assert.equal(JSON.stringify(result).includes("test-secret-key-long-enough"), false);
  });
});

test("provider rejects rate limits and invalid input without exposing provider response bodies", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model"
  }, async () => {
    const provider = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), async () =>
      new Response("private provider error", { status: 429 })
    );
    await assert.rejects(provider.generate({ messages: [{ role: "user", content: "hello" }] }), /rate limit/);
    await assert.rejects(provider.generate({ messages: [{ role: "user", content: " " }] }), /invalid message/);
    await assert.rejects(provider.generate({ messages: Array.from({ length: 65 }, () => ({ role: "user", content: "x" })) }), /message limits/);
  });
});


test("provider advertises bounded tools and parses function-call envelopes without executing them", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model"
  }, async () => {
    let captured;
    const expectedArguments = JSON.stringify({ status: "active", limit: 10 });
    const provider = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), async (_url, init) => {
      captured = JSON.parse(init.body);
      return new Response(JSON.stringify({
        model: "test-model",
        choices: [{
          message: {
            content: "",
            tool_calls: [{
              id: "call-1",
              type: "function",
              function: { name: "academic.courses.list", arguments: expectedArguments }
            }]
          }
        }]
      }), { status: 200, headers: { "content-type": "application/json" } });
    });
    const result = await provider.generate({
      messages: [{ role: "user", content: "List active courses." }],
      tools: [{
        type: "function",
        function: {
          name: "academic.courses.list",
          description: "List courses.",
          parameters: { type: "object", additionalProperties: false }
        }
      }]
    });
    assert.equal(captured.tool_choice, "auto");
    assert.equal(captured.tools[0].function.name, "academic.courses.list");
    assert.equal(result.content, "");
    assert.deepEqual(result.toolCalls, [{
      id: "call-1",
      name: "academic.courses.list",
      arguments: expectedArguments
    }]);
  });
});

test("provider rejects malformed and oversized model tool-call envelopes", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model"
  }, async () => {
    const malformed = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "", tool_calls: [{ id: "x", function: { name: "bad name", arguments: JSON.stringify({ status: "active", limit: 10 }) } }] } }] }), { status: 200 })
    );
    await assert.rejects(malformed.generate({ messages: [{ role: "user", content: "run" }] }), /invalid tool call/);
  });
});


test("provider forwards caller cancellation to its outbound HTTPS request", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model"
  }, async () => {
    let observedSignal;
    const provider = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), async (_url, init) => {
      observedSignal = init.signal;
      return new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(new Error("request aborted")), { once: true });
      });
    });
    const controller = new AbortController();
    const pending = provider.generate({
      messages: [{ role: "user", content: "hello" }],
      signal: controller.signal
    });
    controller.abort(new Error("cancelled by owner"));
    await assert.rejects(pending, /provider request failed or timed out/);
    assert.equal(observedSignal.aborted, true);
  });
});


test("provider rejects duplicate or non-function tool-call identifiers", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model"
  }, async () => {
    const duplicate = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), async () =>
      new Response(JSON.stringify({
        choices: [{ message: { content: "", tool_calls: [
          { id: "call-1", type: "function", function: { name: "academic.courses.list", arguments: "{}" } },
          { id: "call-1", type: "function", function: { name: "academic.courses.list", arguments: "{}" } }
        ] } }]
      }), { status: 200 })
    );
    await assert.rejects(duplicate.generate({ messages: [{ role: "user", content: "List courses" }] }), /duplicate tool-call identifiers/);
    const wrongType = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), async () =>
      new Response(JSON.stringify({
        choices: [{ message: { content: "", tool_calls: [
          { id: "call-2", type: "custom", function: { name: "academic.courses.list", arguments: "{}" } }
        ] } }]
      }), { status: 200 })
    );
    await assert.rejects(wrongType.generate({ messages: [{ role: "user", content: "List courses" }] }), /invalid tool call/);
  });
});


test("provider streams bounded assistant deltas and assembles the final response", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model"
  }, async () => {
    let captured;
    const events = [
      { id: "stream-request-1", model: "test-model", choices: [{ delta: { role: "assistant", content: "Hello " } }] },
      { id: "stream-request-1", model: "test-model", choices: [{ delta: { content: "from a live stream." } }] }
    ];
    const body = events.map(event => "data: " + JSON.stringify(event) + "\n\n").join("") + "data: [DONE]\n\n";
    const provider = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), async (url, init) => {
      captured = { url, init };
      return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
    });
    const deltas = [];
    const result = await provider.generateStream({
      idempotencyKey: "message-stream-1:round:0",
      messages: [{ role: "user", content: "Say hello." }]
    }, delta => { deltas.push(delta); });
    assert.equal(captured.url, "https://provider.example/v1/chat/completions");
    assert.equal(captured.init.headers.accept, "text/event-stream");
    assert.equal(captured.init.headers["idempotency-key"], "message-stream-1:round:0");
    assert.equal(JSON.parse(captured.init.body).stream, true);
    assert.deepEqual(deltas, ["Hello ", "from a live stream."]);
    assert.equal(result.content, "Hello from a live stream.");
    assert.equal(result.providerRequestId, "stream-request-1");
    assert.equal(result.model, "test-model");
  });
});

test("provider requests and normalizes usage metadata from streamed completions", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model"
  }, async () => {
    let captured;
    const body = [
      "data: " + JSON.stringify({ id: "usage-stream-1", model: "test-model", choices: [{ delta: { content: "Metered response." } }] }) + "\n\n",
      "data: " + JSON.stringify({ id: "usage-stream-1", model: "test-model", choices: [], usage: { prompt_tokens: 80, completion_tokens: 12, total_tokens: 92 } }) + "\n\n",
      "data: [DONE]\n\n"
    ].join("");
    const provider = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), async (_url, init) => {
      captured = JSON.parse(init.body);
      return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
    });
    const result = await provider.generateStream({ messages: [{ role: "user", content: "Respond." }] }, () => undefined);
    assert.deepEqual(captured.stream_options, { include_usage: true });
    assert.deepEqual(result.usage, { inputTokens: 80, outputTokens: 12, totalTokens: 92 });
  });
});

test("provider assembles streamed tool-call argument fragments without executing them", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model"
  }, async () => {
    const events = [
      { choices: [{ delta: { tool_calls: [{ index: 0, id: "call-stream-1", type: "function", function: { name: "academic.courses.list", arguments: "{\"status\":" } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: "\"active\"}" } }] } }] }
    ];
    const body = events.map(event => "data: " + JSON.stringify(event) + "\n\n").join("") + "data: [DONE]\n\n";
    const provider = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), async () =>
      new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } })
    );
    const result = await provider.generateStream({ messages: [{ role: "user", content: "List active courses." }] }, () => undefined);
    assert.equal(result.content, "");
    assert.deepEqual(result.toolCalls, [{
      id: "call-stream-1", name: "academic.courses.list", arguments: "{\"status\":\"active\"}"
    }]);
  });
});

test("provider rejects incomplete streaming responses instead of committing partial output", async () => {
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://provider.example",
    ULMS_AGENT_API_KEY: "test-secret-key-long-enough",
    ULMS_AGENT_MODEL: "test-model"
  }, async () => {
    const body = "data: " + JSON.stringify({ choices: [{ delta: { content: "partial" } }] }) + "\n\n";
    const provider = new OpenAiCompatibleAgentProvider(new AgentModelConfigurationService(), async () =>
      new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } })
    );
    await assert.rejects(provider.generateStream({ messages: [{ role: "user", content: "Continue." }] }, () => undefined), /ended before completion/);
  });
});

test("model gateway falls back to a non-streaming provider while preserving delta callbacks", async () => {
  const provider = {
    isConfigured: () => true,
    async generate() { return { content: "Fallback response.", model: "fallback-model" }; }
  };
  const gateway = new AgentModelGateway(provider);
  const deltas = [];
  const result = await gateway.generateStream({ messages: [{ role: "user", content: "hello" }] }, delta => deltas.push(delta));
  assert.deepEqual(deltas, ["Fallback response."]);
  assert.equal(result.content, "Fallback response.");
});


test("approved MAC snapshot is used only when no process configuration is supplied", async () => {
  await withEnvironment({}, () => {
    let calls = 0;
    const mac = {
      getApprovedAgentConfiguration() {
        calls++;
        return {
          provider: "openai-compatible",
          baseUrl: "https://mac-provider.example",
          apiKey: "mac-secret-key-long-enough",
          model: "mac-model",
          timeoutMs: 30000,
          maxOutputTokens: 1024,
          version: "approved-v7"
        };
      }
    };
    const current = new AgentModelConfigurationService(mac).current;
    assert.equal(calls, 1);
    assert.equal(current.baseUrl, "https://mac-provider.example");
    assert.equal(current.version, "approved-v7");
  });
});

test("explicit process settings override MAC and incomplete authoritative settings fail closed", async () => {
  const mac = {
    getApprovedAgentConfiguration() {
      throw new Error("MAC must not be consulted when process configuration is authoritative");
    }
  };
  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible",
    ULMS_AGENT_BASE_URL: "https://process-provider.example",
    ULMS_AGENT_API_KEY: "process-secret-key-long-enough",
    ULMS_AGENT_MODEL: "process-model"
  }, () => {
    const current = new AgentModelConfigurationService(mac).current;
    assert.equal(current.baseUrl, "https://process-provider.example");
    assert.equal(current.model, "process-model");
  });

  await withEnvironment({
    ULMS_AGENT_ENABLED: "true",
    ULMS_AGENT_PROVIDER: "openai-compatible"
  }, () => {
    assert.throws(() => new AgentModelConfigurationService({
      getApprovedAgentConfiguration() {
        throw new Error("must not fall back to MAC");
      }
    }).current, /HTTPS base URL/);
  });
});

test("explicit process disablement overrides an enabled MAC snapshot", async () => {
  await withEnvironment({ ULMS_AGENT_ENABLED: "false" }, () => {
    const configuration = new AgentModelConfigurationService({
      getApprovedAgentConfiguration() {
        throw new Error("disabled process source must remain authoritative");
      }
    });
    assert.equal(configuration.current, null);
  });
});
