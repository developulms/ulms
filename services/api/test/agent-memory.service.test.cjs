const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { AgentMemoryService } = require("../dist/agent/agent-memory.service");

function matches(row, filter) {
  for (const [key, expected] of Object.entries(filter)) {
    const actual = row[key];
    if (expected && typeof expected === "object" && !(expected instanceof Date)) {
      if (expected.$gt && !(actual > expected.$gt)) return false;
    } else if (actual !== expected) return false;
  }
  return true;
}

class MemoryCollection {
  constructor(rows = []) { this.rows = rows; }
  async findOne(filter) { return this.rows.find(row => matches(row, filter)) ?? null; }
  async insertOne(row) { this.rows.push({ ...row }); return { acknowledged: true }; }
  async countDocuments(filter) { return this.rows.filter(row => matches(row, filter)).length; }
  async deleteOne(filter) {
    const index = this.rows.findIndex(row => matches(row, filter));
    if (index < 0) return { deletedCount: 0 };
    this.rows.splice(index, 1);
    return { deletedCount: 1 };
  }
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
      limit(count) { rows = rows.slice(0, count); return cursor; },
      async toArray() { return rows; }
    };
    return cursor;
  }
}

function fixture(initial = []) {
  const memories = new MemoryCollection(initial);
  const conversations = new MemoryCollection([{
    _id: "22222222-2222-4222-8222-222222222222",
    tenantId: "tenant-a", ownerId: "user-a", status: "active"
  }]);
  const context = new TenantContextService();
  const events = [];
  const collections = {
    forCollection(name) {
      if (name === "agent_memories") return memories;
      if (name === "agent_conversations") return conversations;
      throw new Error("unexpected collection");
    }
  };
  const mongo = { async withTransaction(operation) { return operation({}); } };
  const outbox = { async append(event) { events.push(event); } };
  const authorization = new AuthorizationService(context);
  const service = new AgentMemoryService(context, collections, mongo, outbox, authorization);
  const run = (subjectId, permissions, operation) => context.run({
    tenantId: "tenant-a",
    subjectId,
    principal: {
      subjectId, tenantIds: ["tenant-a"], roles: ["staff"],
      permissions, mfaVerified: false
    }
  }, operation);
  return { service, memories, events, run };
}

test("user explicitly saves, lists and deletes tenant-scoped memory with audit events", async () => {
  const f = fixture();
  const created = await f.run("user-a", ["agent.memory.manage"], () =>
    f.service.create({
      title: "Response style",
      content: "Prefer concise explanations.",
      category: "preference",
      sourceConversationId: "22222222-2222-4222-8222-222222222222"
    })
  );
  assert.equal(created.category, "preference");
  assert.equal(created.content, "Prefer concise explanations.");
  assert.ok(Date.parse(created.expiresAt) > Date.now());
  assert.equal("tenantId" in created, false);
  assert.equal(f.events[0].eventType, "agent.memory.created");
  const listed = await f.run("user-a", ["agent.memory.manage"], () => f.service.list());
  assert.equal(listed.length, 1);
  assert.equal(listed[0].id, created.id);
  const deleted = await f.run("user-a", ["agent.memory.manage"], () => f.service.delete(created.id));
  assert.deepEqual(deleted, { id: created.id, deleted: true });
  assert.equal(f.memories.rows.length, 0);
  assert.equal(f.events.at(-1).eventType, "agent.memory.deleted");
});

test("memory management rejects missing permission, PII, credentials and invalid categories", async () => {
  const f = fixture();
  await assert.rejects(f.run("user-a", [], () => f.service.list()), /lacks a required permission/);
  await assert.rejects(f.run("user-a", ["agent.memory.manage"], () => f.service.create({
    title: "Contact",
    content: "Contact me at person@example.com",
    category: "preference"
  })), /sensitive data/);
  await assert.rejects(f.run("user-a", ["agent.memory.manage"], () => f.service.create({
    title: "Credential",
    content: "password: do-not-store",
    category: "preference"
  })), /sensitive data/);
  await assert.rejects(f.run("user-a", ["agent.memory.manage"], () => f.service.create({
    title: "Bad category",
    content: "Some context",
    category: "instruction"
  })), /category/);
  assert.equal(f.memories.rows.length, 0);
});

test("memory management enforces the active-memory limit and source ownership", async () => {
  const rows = Array.from({ length: 25 }, (_, index) => ({
    _id: "memory-" + index, tenantId: "tenant-a", ownerId: "user-a",
    title: "Memory " + index, content: "Context " + index, category: "preference",
    status: "active", createdAt: new Date(), updatedAt: new Date(),
    expiresAt: new Date(Date.now() + 86400000)
  }));
  const f = fixture(rows);
  await assert.rejects(f.run("user-a", ["agent.memory.manage"], () => f.service.create({
    title: "Memory 26", content: "More context", category: "preference"
  })), /limit has been reached/);
  await assert.rejects(f.run("user-b", ["agent.memory.manage"], () => f.service.create({
    title: "Foreign source", content: "Some context", category: "project_context",
    sourceConversationId: "22222222-2222-4222-8222-222222222222"
  })), /source conversation is unavailable/);
  await assert.rejects(f.run("user-b", ["agent.memory.manage"], () => f.service.delete("memory-0")), /unavailable/);
});
