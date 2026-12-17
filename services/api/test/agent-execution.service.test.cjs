const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AgentExecutionService } = require("../dist/agent/agent-execution.service");

function matches(row, filter) {
  if (filter.$or && !filter.$or.some(item => matches(row, item))) return false;
  for (const [key, expected] of Object.entries(filter)) {
    if (key === "$or") continue;
    const actual = row[key];
    if (expected && typeof expected === "object" && !Array.isArray(expected)) {
      if (expected.$in && !expected.$in.includes(actual)) return false;
      if (expected.$lt && !(actual instanceof Date && actual < expected.$lt)) return false;
      if (expected.$gt && !(actual instanceof Date && actual > expected.$gt)) return false;
    } else if (actual !== expected) return false;
  }
  return true;
}

class MemoryCollection {
  constructor(rows = []) { this.rows = rows; }
  async findOne(filter) { return this.rows.find(row => matches(row, filter)) ?? null; }
  async updateOne(filter, update) {
    const row = this.rows.find(item => matches(item, filter));
    if (!row) return { matchedCount: 0, modifiedCount: 0 };
    Object.assign(row, update.$set ?? {});
    for (const key of Object.keys(update.$unset ?? {})) delete row[key];
    for (const [key, amount] of Object.entries(update.$inc ?? {})) row[key] = (row[key] ?? 0) + amount;
    return { matchedCount: 1, modifiedCount: 1 };
  }
  async insertOne(row) { this.rows.push({ ...row }); return { acknowledged: true }; }
  find(filter) {
    let rows = this.rows.filter(row => matches(row, filter));
    const cursor = {
      sort(spec) {
        const [[key, direction]] = Object.entries(spec);
        rows = [...rows].sort((a, b) => direction < 0
          ? new Date(b[key]).getTime() - new Date(a[key]).getTime()
          : new Date(a[key]).getTime() - new Date(b[key]).getTime());
        return cursor;
      },
      limit(value) { rows = rows.slice(0, value); return cursor; },
      async toArray() { return rows; }
    };
    return cursor;
  }
}

function fixture({ configured = true, generate, toolClient } = {}) {
  const now = new Date();
  const messages = new MemoryCollection([{
    _id: "11111111-1111-4111-8111-111111111111",
    tenantId: "tenant-a",
    conversationId: "22222222-2222-4222-8222-222222222222",
    ownerId: "user-a",
    role: "user",
    content: "Summarize the academic calendar.",
    status: "received",
    createdAt: now
  }]);
  const conversations = new MemoryCollection([{
    _id: "22222222-2222-4222-8222-222222222222",
    tenantId: "tenant-a",
    ownerId: "user-a",
    title: "Calendar",
    status: "active",
    messageCount: 1,
    createdAt: now,
    updatedAt: now
  }]);
  const collections = { agent_messages: messages, agent_conversations: conversations };
  const mongo = {
    isConnected: true,
    db: { collection(name) { return collections[name]; } },
    async withTransaction(operation) { return operation({}); }
  };
  const context = new TenantContextService();
  const audits = [];
  const worker = {
    require() { return { workerId: "agent-worker", correlationId: "corr-1" }; },
    assertPermission(permission) {
      if (!["agent.execute", "audit.write"].includes(permission)) throw new Error("missing permission");
    }
  };
  const audit = { async append(action, resource, id, outcome) { audits.push({ action, resource, id, outcome }); } };
  const model = {
    isConfigured: configured,
    async generate(request) { return generate ? generate(request) : { content: "The calendar covers the academic year and its scheduled terms.", model: "test-model" }; }
  };
  const tools = toolClient ?? {
    async listTools() { return []; },
    async execute() { throw new Error("No tools are configured in this fixture."); }
  };
  const service = new AgentExecutionService(mongo, context, worker, audit, model, tools);
  const event = {
    _id: "event-1",
    tenantId: "tenant-a",
    eventType: "agent.message.received",
    schemaVersion: 1,
    aggregateType: "agent_conversation",
    aggregateId: "22222222-2222-4222-8222-222222222222",
    payload: {
      conversationId: "22222222-2222-4222-8222-222222222222",
      messageId: "11111111-1111-4111-8111-111111111111",
      ownerId: "user-a"
    },
    status: "processing",
    attempts: 1,
    occurredAt: now,
    availableAt: now,
    updatedAt: now
  };
  return { service, messages, conversations, audits, event };
}

test("agent worker persists exactly one assistant response and completes the source message", async () => {
  const f = fixture();
  await f.service.process(f.event);
  assert.equal(f.messages.rows.length, 2);
  assert.equal(f.messages.rows[0].status, "completed");
  assert.equal(f.messages.rows[1].role, "assistant");
  assert.equal(f.messages.rows[1].content, "The calendar covers the academic year and its scheduled terms.");
  assert.equal(f.conversations.rows[0].messageCount, 2);
  assert.equal(f.audits.at(-1).outcome, "succeeded");
});

test("replayed agent events are idempotent after a committed assistant response", async () => {
  const f = fixture();
  await f.service.process(f.event);
  await f.service.process(f.event);
  assert.equal(f.messages.rows.filter(row => row.role === "assistant").length, 1);
});

test("agent worker fails closed when the provider is disabled", async () => {
  const f = fixture({ configured: false });
  await f.service.process(f.event);
  assert.equal(f.messages.rows[0].status, "failed");
  assert.equal(f.messages.rows[0].errorCode, "provider_unconfigured");
  assert.equal(f.messages.rows.filter(row => row.role === "assistant").length, 0);
});

test("agent worker cannot load a message from another tenant", async () => {
  const f = fixture();
  const event = { ...f.event, tenantId: "tenant-b" };
  await assert.rejects(f.service.process(event), /not found/);
});


test("transient provider failures release the message lease for bounded outbox retry", async () => {
  const f = fixture({ generate: async () => { throw new Error("provider unavailable"); } });
  await assert.rejects(f.service.process(f.event), /provider unavailable/);
  assert.equal(f.messages.rows[0].status, "received");
  assert.equal(f.messages.rows[0].errorCode, "provider_or_execution_error");
  assert.equal(f.messages.rows.filter(row => row.role === "assistant").length, 0);
});

test("terminal provider failures mark the user message failed instead of leaving it pending", async () => {
  const f = fixture({ generate: async () => { throw new Error("provider unavailable"); } });
  f.event.attempts = 12;
  await f.service.process(f.event);
  assert.equal(f.messages.rows[0].status, "failed");
  assert.equal(f.messages.rows[0].errorCode, "provider_or_execution_error");
  assert.equal(f.messages.rows.filter(row => row.role === "assistant").length, 0);
});

test("agent worker executes only advertised read-only model tool calls and returns tool results to the model", async () => {
  const modelRequests = [];
  const invocations = [];
  const toolClient = {
    async listTools() {
      return [{
        type: "function",
        function: {
          name: "academic.courses.list",
          description: "List academic courses in the authenticated institution.",
          parameters: {
            type: "object",
            properties: { status: { type: "string" }, limit: { type: "integer" } },
            additionalProperties: false
          }
        }
      }];
    },
    async execute(invocation) {
      invocations.push(invocation);
      return { toolId: invocation.toolId, items: [{ code: "CS101", title: "Introduction to Computing" }], limit: 25 };
    }
  };
  const f = fixture({
    toolClient,
    generate: async request => {
      modelRequests.push(request);
      if (modelRequests.length === 1) {
        return {
          content: "",
          model: "test-model",
          toolCalls: [{
            id: "call-1",
            type: "function",
            function: {
              name: "academic.courses.list",
              arguments: "{\"status\":\"active\",\"limit\":25}"
            }
          }]
        };
      }
      return { content: "The institution has an active course named Introduction to Computing (CS101).", model: "test-model" };
    }
  });
  await f.service.process(f.event);
  assert.equal(invocations.length, 1);
  assert.equal(invocations[0].toolId, "academic.courses.list");
  assert.equal(invocations[0].tenantId, "tenant-a");
  assert.equal(invocations[0].subjectId, "user-a");
  assert.equal(invocations[0].messageId, f.event.payload.messageId);
  assert.equal(modelRequests[0].tools[0].function.name, "academic.courses.list");
  assert.equal(modelRequests[1].messages.at(-1).role, "tool");
  assert.match(modelRequests[1].messages.at(-1).content, /Introduction to Computing/);
  assert.match(f.messages.rows.find(row => row.role === "assistant").content, /CS101/);
});

test("agent worker never executes a model-requested tool outside the server-advertised allow-list", async () => {
  const invocations = [];
  const toolClient = {
    async listTools() {
      return [{
        type: "function",
        function: { name: "academic.courses.list", description: "Read courses.", parameters: { type: "object", additionalProperties: false, properties: {} } }
      }];
    },
    async execute(invocation) { invocations.push(invocation); return {}; }
  };
  const f = fixture({
    toolClient,
    generate: async request => request.messages.some(message => message.role === "tool")
      ? { content: "The requested tool is not available.", model: "test-model" }
      : {
          content: "",
          model: "test-model",
          toolCalls: [{
            id: "call-unknown",
            type: "function",
            function: { name: "academic.grades.release", arguments: "{}" }
          }]
        }
  });
  await f.service.process(f.event);
  assert.equal(invocations.length, 0);
  assert.match(f.messages.rows.find(row => row.role === "assistant").content, /not available/);
});

test("agent worker stops autonomous planning at its bounded round limit", async () => {
  let modelCalls = 0;
  const invocations = [];
  const toolClient = {
    async listTools() {
      return [{
        type: "function",
        function: {
          name: "academic.courses.list",
          description: "Read academic courses.",
          parameters: { type: "object", properties: {}, additionalProperties: false }
        }
      }];
    },
    async execute(invocation) {
      invocations.push(invocation);
      return { toolId: invocation.toolId, items: [], limit: 1 };
    }
  };
  const f = fixture({
    toolClient,
    generate: async () => {
      modelCalls += 1;
      return {
        content: "",
        model: "test-model",
        toolCalls: [{
          id: "call-" + modelCalls,
          type: "function",
          function: { name: "academic.courses.list", arguments: "{}" }
        }]
      };
    }
  });
  await assert.rejects(f.service.process(f.event), /bounded tool-planning rounds/);
  assert.equal(modelCalls, 4);
  assert.equal(invocations.length, 3);
  assert.equal(f.messages.rows[0].status, "received");
});
