const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const { AgentToolExecutionClient } = require("../dist/agent/agent-tool-execution.client");

const SECRET = "test-internal-agent-tool-secret-at-least-32-characters";

function withEnvironment(values, operation) {
  const previous = {};
  for (const key of Object.keys(values)) {
    previous[key] = process.env[key];
    process.env[key] = values[key];
  }
  return Promise.resolve().then(operation).finally(() => {
    for (const key of Object.keys(values)) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
}

test("worker tool client signs HTTPS discovery and maps only read-only allow-listed tools", async () => {
  await withEnvironment({
    ULMS_AGENT_INTERNAL_API_BASE_URL: "https://ulms.example/api",
    ULMS_AGENT_INTERNAL_TOOL_SECRET: SECRET
  }, async () => {
    let captured;
    const client = new AgentToolExecutionClient(async (url, init) => {
      captured = { url, init };
      return new Response(JSON.stringify([{
        id: "academic.courses.list",
        description: "List academic courses.",
        sideEffect: false,
        inputSchema: { type: "object", properties: {}, additionalProperties: false }
      }]), { status: 200 });
    });
    const tools = await client.listTools();
    assert.equal(captured.url, "https://ulms.example/api/agent/internal/tools");
    assert.equal(tools[0].function.name, "academic.courses.list");
    const expected = createHmac("sha256", SECRET)
      .update(captured.init.headers["x-ulms-agent-timestamp"] + "\n" +
        captured.init.headers["x-ulms-agent-nonce"] + "\nGET\n/agent/internal/tools\n", "utf8")
      .digest("hex");
    assert.equal(captured.init.headers["x-ulms-agent-signature"], expected);
  });
});

test("worker tool client signs execution envelopes and validates the API result", async () => {
  await withEnvironment({
    ULMS_AGENT_INTERNAL_API_BASE_URL: "https://ulms.example/api",
    ULMS_AGENT_INTERNAL_TOOL_SECRET: SECRET
  }, async () => {
    let captured;
    const client = new AgentToolExecutionClient(async (url, init) => {
      captured = { url, init };
      return new Response(JSON.stringify({
        toolId: "academic.courses.list",
        items: [{ code: "CS101", title: "Computing" }],
        limit: 10
      }), { status: 200 });
    });
    const invocation = {
      messageId: "11111111-1111-4111-8111-111111111111",
      conversationId: "22222222-2222-4222-8222-222222222222",
      tenantId: "tenant-a",
      subjectId: "staff-a",
      executionId: "33333333-3333-4333-8333-333333333333",
      leaseOwner: "agent-worker:lease-1",
      toolCallId: "call-1",
      toolId: "academic.courses.list",
      input: { status: "active", limit: 10 }
    };
    const result = await client.execute(invocation);
    assert.equal(captured.url, "https://ulms.example/api/agent/internal/tools/execute");
    assert.deepEqual(JSON.parse(captured.init.body), invocation);
    const expected = createHmac("sha256", SECRET)
      .update(captured.init.headers["x-ulms-agent-timestamp"] + "\n" +
        captured.init.headers["x-ulms-agent-nonce"] + "\nPOST\n/agent/internal/tools/execute\n" +
        captured.init.body, "utf8")
      .digest("hex");
    assert.equal(captured.init.headers["x-ulms-agent-signature"], expected);
    assert.equal(result.items[0].code, "CS101");
  });
});

test("worker tool client does not advertise tools when internal execution is unconfigured", async () => {
  await withEnvironment({
    ULMS_AGENT_INTERNAL_API_BASE_URL: "",
    ULMS_AGENT_INTERNAL_TOOL_SECRET: ""
  }, async () => {
    const client = new AgentToolExecutionClient(async () => {
      throw new Error("fetch must not be called");
    });
    assert.deepEqual(await client.listTools(), []);
    await assert.rejects(client.execute({
      messageId: "11111111-1111-4111-8111-111111111111",
      conversationId: "22222222-2222-4222-8222-222222222222",
      tenantId: "tenant-a", subjectId: "staff-a",
      executionId: "33333333-3333-4333-8333-333333333333",
      leaseOwner: "agent-worker:lease-1", toolCallId: "call-1",
      toolId: "academic.courses.list", input: {}
    }), /not configured/);
  });
});

test("worker tool client rejects non-HTTPS internal API endpoints", async () => {
  await withEnvironment({
    ULMS_AGENT_INTERNAL_API_BASE_URL: "http://ulms.example/api",
    ULMS_AGENT_INTERNAL_TOOL_SECRET: SECRET
  }, async () => {
    const client = new AgentToolExecutionClient(async () => new Response("[]"));
    await assert.rejects(client.listTools(), /must use HTTPS/);
  });
});
