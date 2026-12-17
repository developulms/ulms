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
    let rows = this.rows.filter(row => Object.entries(filter).every(([key, value]) => row[key] === value));
    const cursor = {
      sort(spec) {
        const [[key, direction]] = Object.entries(spec);
        rows = [...rows].sort((a, b) => direction < 0
          ? new Date(b[key]).getTime() - new Date(a[key]).getTime()
          : new Date(a[key]).getTime() - new Date(b[key]).getTime());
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
  const collections = {
    forCollection(name) {
      const collection = name === "agent_conversations" ? conversations : messages;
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
  const mongo = { async withTransaction(operation) { return operation({}); } };
  const service = new AgentConversationService(tenantContext, collections, mongo, outbox);
  return { service, tenantContext, conversations, messages, events };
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
