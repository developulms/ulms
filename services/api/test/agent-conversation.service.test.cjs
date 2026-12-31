const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AgentConversationService } = require("../dist/agent/agent-conversation.service");
const { MongoService } = require("../dist/database/mongo.service");
const { TenantMongoCollectionFactory } = require("../dist/tenancy/tenant-mongo-collection.factory");

class MemoryCollection {
  constructor() { this.rows = []; }
  async insertOne(value) { this.rows.push({ ...value }); return { acknowledged: true }; }
  async findOne(filter) {
    return this.rows.find(row => Object.entries(filter).every(([key, value]) => row[key] === value)) ?? null;
  }
  find(filter) {
    const matches = (row, query) => Object.entries(query).every(([key, value]) => {
      if (key === "$or") return Array.isArray(value) && value.some(clause => matches(row, clause));
      if (value && typeof value === "object" && "$exists" in value) return (row[key] !== undefined) === value.$exists;
      if (value && typeof value === "object" && "$gt" in value) {
        const left = row[key] instanceof Date ? row[key].getTime() : row[key];
        const right = value.$gt instanceof Date ? value.$gt.getTime() : value.$gt;
        return left > right;
      }
      if (row[key] instanceof Date && value instanceof Date) return row[key].getTime() === value.getTime();
      return row[key] === value;
    });
    let rows = this.rows.filter(row => matches(row, filter));
    const cursor = {
      sort(spec) {
        const entries = Object.entries(spec);
        rows = [...rows].sort((a, b) => {
          for (const [key, direction] of entries) {
            const left = a[key] instanceof Date ? a[key].getTime() : a[key];
            const right = b[key] instanceof Date ? b[key].getTime() : b[key];
            if (left < right) return direction < 0 ? 1 : -1;
            if (left > right) return direction < 0 ? -1 : 1;
          }
          return 0;
        });
        return cursor;
      },
      limit(count) { rows = rows.slice(0, count); return cursor; },
      async toArray() { return rows; }
    };
    return cursor;
  }
  async updateOne(filter, update) {
    const row = this.rows.find(item => Object.entries(filter).every(([key, value]) => item[key] === value));
    if (!row) return { matchedCount: 0 };
    Object.assign(row, update.$set ?? {});
    for (const [key, value] of Object.entries(update.$inc ?? {})) row[key] = (row[key] ?? 0) + value;
    return { matchedCount: 1 };
  }
}

function fixture() {
  const tenantContext = new TenantContextService();
  const conversations = new MemoryCollection();
  const messages = new MemoryCollection();
  const usageRecords = new MemoryCollection();
  const collections = {
    forCollection(name) {
      const collection = name === "agent_conversations" ? conversations : name === "agent_usage_records" ? usageRecords : messages;
      return {
        insertOne(value, session) {
          assert.equal(value.tenantId, tenantContext.require().tenantId);
          return collection.insertOne(value, session);
        },
        findOne(filter) {
          return collection.findOne({ ...filter, tenantId: tenantContext.require().tenantId });
        },
        find(filter) {
          return collection.find({ ...filter, tenantId: tenantContext.require().tenantId });
        },
        updateOne(filter, update, session) {
          return collection.updateOne({ ...filter, tenantId: tenantContext.require().tenantId }, update, session);
        }
      };
    }
  };
  const events = [];
  const outbox = { async append(event) { events.push(event); return "event-id"; } };
  const mongo = {
    db: { collection(name) { assert.equal(name, "agent_messages"); return messages; } },
    async withTransaction(operation) { return operation({}); }
  };
  const service = new AgentConversationService(tenantContext, collections, mongo, outbox);
  return { service, tenantContext, conversations, messages, usageRecords, events };
}

test("agent conversation creation is tenant and subject scoped", async () => {
  const f = fixture();
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, () =>
    f.service.createConversation("Research assistant")
  );
  assert.equal(result.title, "Research assistant");
  assert.equal(f.conversations.rows[0].tenantId, "tenant-a");
  assert.equal(f.conversations.rows[0].ownerId, "user-a");
  assert.equal(f.events[0].eventType, "agent.conversation.created");
});

test("agent messages persist with their conversation and publish an outbox event", async () => {
  const f = fixture();
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    const conversation = await f.service.createConversation();
    const message = await f.service.submitMessage(conversation.id, "  Explain photosynthesis.  ");
    return { conversation, message };
  });
  assert.equal(result.message.content, "Explain photosynthesis.");
  assert.equal(result.message.role, "user");
  assert.equal(result.message.status, "received");
  assert.equal(f.messages.rows[0].tenantId, "tenant-a");
  assert.equal(f.conversations.rows[0].messageCount, 1);
  assert.equal(f.events.at(-1).eventType, "agent.message.received");
  assert.equal(f.events.at(-1).payload.messageId, result.message.id);
  assert.equal("content" in f.events.at(-1).payload, false);
});

test("agent conversation reads cannot cross subject ownership", async () => {
  const f = fixture();
  const created = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, () =>
    f.service.createConversation()
  );
  await assert.rejects(
    f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-b" }, () =>
      f.service.getConversation(created.id)
    ),
    /conversation is unavailable/
  );
});

test("agent messages reject blank and oversized input", async () => {
  const f = fixture();
  await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    const conversation = await f.service.createConversation();
    await assert.rejects(f.service.submitMessage(conversation.id, "   "), /Message content/);
    await assert.rejects(f.service.submitMessage(conversation.id, "x".repeat(16001)), /Message content/);
    assert.equal(f.messages.rows.length, 0);
  });
});


test("agent module construction does not require an eagerly connected database", () => {
  const context = new TenantContextService();
  const mongo = new MongoService();
  const collections = new TenantMongoCollectionFactory(mongo, context);
  assert.doesNotThrow(() => new AgentConversationService(context, collections, mongo, { append: async () => "event-id" }));
});


test("agent conversations cannot cross tenant boundaries even for the same subject", async () => {
  const f = fixture();
  const created = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, () =>
    f.service.createConversation("Private to tenant A")
  );
  await assert.rejects(
    f.tenantContext.run({ tenantId: "tenant-b", subjectId: "user-a" }, () =>
      f.service.getConversation(created.id)
    ),
    /conversation is unavailable/
  );
  const tenantBConversations = await f.tenantContext.run(
    { tenantId: "tenant-b", subjectId: "user-a" },
    () => f.service.listConversations()
  );
  assert.equal(tenantBConversations.length, 0);
});


test("agent message cancellation is tenant and owner scoped and idempotent", async () => {
  const f = fixture();
  const created = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    const conversation = await f.service.createConversation();
    const message = await f.service.submitMessage(conversation.id, "Please summarize the courses.");
    const cancelled = await f.service.cancelMessage(conversation.id, message.id);
    const repeated = await f.service.cancelMessage(conversation.id, message.id);
    return { conversation, message, cancelled, repeated };
  });
  assert.equal(created.cancelled.status, "cancelled");
  assert.equal(created.repeated.status, "cancelled");
  assert.equal(f.messages.rows[0].errorCode, "cancelled_by_user");
  await assert.rejects(
    f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-b" }, () =>
      f.service.cancelMessage(created.conversation.id, created.message.id)
    ),
    /conversation is unavailable/
  );
});


test("agent message history returns the latest bounded window in chronological order", async () => {
  const f = fixture();
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    const conversation = await f.service.createConversation();
    const first = await f.service.submitMessage(conversation.id, "first");
    const second = await f.service.submitMessage(conversation.id, "second");
    const third = await f.service.submitMessage(conversation.id, "third");
    f.messages.rows[0].createdAt = new Date("2026-01-01T00:00:00.000Z");
    f.messages.rows[1].createdAt = new Date("2026-01-02T00:00:00.000Z");
    f.messages.rows[2].createdAt = new Date("2026-01-03T00:00:00.000Z");
    const latest = await f.service.listMessages(conversation.id, 2);
    return { first, second, third, latest };
  });
  assert.deepEqual(result.latest.map(message => message.id), [result.second.id, result.third.id]);
  assert.deepEqual(result.latest.map(message => message.content), ["second", "third"]);
});


test("agent message event stream replays only tenant-owned messages after a stable cursor", async () => {
  const f = fixture();
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    const conversation = await f.service.createConversation();
    const first = await f.service.submitMessage(conversation.id, "first");
    const second = await f.service.submitMessage(conversation.id, "second");
    f.messages.rows[0].createdAt = new Date("2026-01-01T00:00:00.000Z");
    f.messages.rows[1].createdAt = new Date("2026-01-02T00:00:00.000Z");
    const events = await new Promise((resolve, reject) => {
      const received = [];
      let subscription;
      const timeout = setTimeout(() => { subscription.unsubscribe(); reject(new Error("message event stream timed out")); }, 2500);
      subscription = f.service.streamMessages(conversation.id).subscribe({
        next: event => {
          if (event.type !== "message") return;
          received.push(event);
          if (received.length === 2) { clearTimeout(timeout); subscription.unsubscribe(); resolve(received); }
        },
        error: error => { clearTimeout(timeout); reject(error); }
      });
    });
    assert.equal(events[0].data.id, first.id);
    assert.equal(events[1].data.id, second.id);
    assert.equal(events[0].id, "2026-01-01T00:00:00.000Z|" + first.id);
    const cursor = events[1].id;
    const third = await f.service.submitMessage(conversation.id, "third");
    f.messages.rows[2].createdAt = new Date("2026-01-03T00:00:00.000Z");
    const replayed = await new Promise((resolve, reject) => {
      const received = [];
      let subscription;
      const timeout = setTimeout(() => { subscription.unsubscribe(); reject(new Error("message replay timed out")); }, 2500);
      subscription = f.service.streamMessages(conversation.id, cursor).subscribe({
        next: event => {
          if (event.type !== "message") return;
          received.push(event);
          if (received.length === 1) { clearTimeout(timeout); subscription.unsubscribe(); resolve(received); }
        },
        error: error => { clearTimeout(timeout); reject(error); }
      });
    });
    assert.deepEqual(replayed.map(event => event.data.id), [third.id]);
    return { conversation, first, second, third };
  });
  await assert.rejects(
    f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-b" }, async () => {
      const stream = f.service.streamMessages(result.conversation.id);
      await new Promise((resolve, reject) => stream.subscribe({ next: resolve, error: reject }));
    }),
    /conversation is unavailable/
  );
});

test("agent message event stream rejects malformed replay cursors", async () => {
  const f = fixture();
  await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    await assert.rejects(
      async () => f.service.streamMessages("00000000-0000-4000-8000-000000000000", "not-a-cursor"),
      /message event cursor/
    );
  });
});


test("agent usage reads are limited to the authenticated owner and current tenant", async () => {
  const f = fixture();
  const createdAt = day => new Date("2026-12-" + String(day).padStart(2, "0") + "T00:00:00.000Z");
  await f.usageRecords.insertOne({
    _id: "usage-a1", tenantId: "tenant-a", ownerId: "user-a", conversationId: "conversation-a",
    messageId: "message-a1", round: 0, provider: "openai-compatible", model: "model-a",
    usageSource: "provider-reported", inputTokens: 100, outputTokens: 20, totalTokens: 120, createdAt: createdAt(1)
  });
  await f.usageRecords.insertOne({
    _id: "usage-a2", tenantId: "tenant-a", ownerId: "user-a", conversationId: "conversation-a",
    messageId: "message-a2", round: 1, provider: "openai-compatible", model: "model-a",
    usageSource: "provider-reported", inputTokens: 200, outputTokens: 40, totalTokens: 240, createdAt: createdAt(2)
  });
  await f.usageRecords.insertOne({
    _id: "usage-a3", tenantId: "tenant-a", ownerId: "user-a", conversationId: "conversation-b",
    messageId: "message-a3", round: 0, provider: "openai-compatible", model: "model-b",
    usageSource: "provider-reported", outputTokens: 10, createdAt: createdAt(3)
  });
  await f.usageRecords.insertOne({
    _id: "usage-other-user", tenantId: "tenant-a", ownerId: "user-b", conversationId: "conversation-c",
    messageId: "message-b", round: 0, provider: "openai-compatible", model: "model-secret",
    usageSource: "provider-reported", totalTokens: 999, createdAt: createdAt(4)
  });
  await f.usageRecords.insertOne({
    _id: "usage-other-tenant", tenantId: "tenant-b", ownerId: "user-a", conversationId: "conversation-d",
    messageId: "message-tenant-b", round: 0, provider: "openai-compatible", model: "model-secret",
    usageSource: "provider-reported", totalTokens: 888, createdAt: createdAt(5)
  });
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, () =>
    f.service.listMyUsage(2)
  );
  assert.equal(result.limit, 2);
  assert.equal(result.recordCount, 2);
  assert.deepEqual(result.items.map(item => item.id), ["usage-a3", "usage-a2"]);
  assert.equal(result.totals.inputTokens, 200);
  assert.equal(result.totals.outputTokens, 50);
  assert.equal(result.totals.totalTokens, 240);
  assert.equal(result.totals.inputTokenRecords, 1);
  assert.equal(result.totals.outputTokenRecords, 2);
  assert.equal(result.totals.totalTokenRecords, 1);
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("ownerId" in result.items[0], false);
  assert.equal("conversationId" in result.items[0], false);
  assert.equal("messageId" in result.items[0], false);
});


test("AI product conversations persist their server-registered product profile", async () => {
  const f = fixture();
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, () =>
    f.service.createConversation("Lecturer workspace", "lecturer")
  );
  assert.equal(result.productId, "lecturer");
  assert.equal(f.conversations.rows[0].productId, "lecturer");
  await assert.rejects(
    f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, () =>
      f.service.createConversation("Unknown product", "root-admin")
    ),
    /product is not registered/
  );
});


test("agent conversation lists can be scoped to one registered AI product or the general agent", async () => {
  const f = fixture();
  await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    await f.service.createConversation("General");
    await f.service.createConversation("Lecturer", "lecturer");
    await f.service.createConversation("Research", "research");
    assert.deepEqual((await f.service.listConversations(20, "lecturer")).map(item => item.productId), ["lecturer"]);
    assert.deepEqual((await f.service.listConversations(20, "general")).map(item => item.title), ["General"]);
  });
});
