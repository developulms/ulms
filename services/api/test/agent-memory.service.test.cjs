const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AgentMemoryService } = require("../dist/agent/agent-memory.service");

function matches(row, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (value && typeof value === "object" && value.$gt) return row[key] instanceof Date && row[key] > value.$gt;
    return row[key] === value;
  });
}

class MemoryCollection {
  constructor() { this.rows = []; }
  async findOne(filter) { return this.rows.find(row => matches(row, filter)) ?? null; }
  async insertOne(value) { this.rows.push({ ...value }); return { acknowledged: true }; }
  async updateOne(filter, update) {
    const row = this.rows.find(item => matches(item, filter));
    if (!row) return { matchedCount: 0 };
    Object.assign(row, update.$set ?? {});
    for (const [key, amount] of Object.entries(update.$inc ?? {})) row[key] = (row[key] ?? 0) + amount;
    return { matchedCount: 1 };
  }
  async deleteOne(filter) {
    const index = this.rows.findIndex(row => matches(row, filter));
    if (index < 0) return { deletedCount: 0 };
    this.rows.splice(index, 1);
    return { deletedCount: 1 };
  }
  async deleteMany(filter) {
    const before = this.rows.length;
    this.rows = this.rows.filter(row => !matches(row, filter));
    return { deletedCount: before - this.rows.length };
  }
  async countDocuments(filter) { return this.rows.filter(row => matches(row, filter)).length; }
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

function fixture() {
  const context = new TenantContextService();
  const preferences = new MemoryCollection();
  const memories = new MemoryCollection();
  const collections = {
    forCollection(name) {
      const collection = name === "agent_memory_preferences" ? preferences : memories;
      const scoped = filter => ({ ...filter, tenantId: context.require().tenantId });
      return {
        findOne: filter => collection.findOne(scoped(filter)),
        find: filter => collection.find(scoped(filter)),
        insertOne: value => {
          assert.equal(value.tenantId, context.require().tenantId);
          return collection.insertOne(value);
        },
        updateOne: (filter, update) => collection.updateOne(scoped(filter), update),
        deleteOne: filter => collection.deleteOne(scoped(filter)),
        deleteMany: filter => collection.deleteMany(scoped(filter)),
        countDocuments: filter => collection.countDocuments(scoped(filter))
      };
    }
  };
  const mongo = { async withTransaction(operation) { return operation({}); } };
  const events = [];
  const outbox = { async append(event) { events.push(event); return "event-id"; } };
  const service = new AgentMemoryService(context, collections, mongo, outbox);
  return { context, service, preferences, memories, events };
}

test("saved agent memory is disabled by default and scoped to tenant and owner", async () => {
  const f = fixture();
  const state = await f.context.run({ tenantId: "tenant-a", subjectId: "user-a" }, () => f.service.getState());
  assert.deepEqual(state, { enabled: false, items: [] });
});

test("memory requires explicit consent, is owner-managed and disabling consent deletes saved entries", async () => {
  const f = fixture();
  await f.context.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    await assert.rejects(f.service.add("Prefers concise responses."), /Enable saved memory/);
    await f.service.setEnabled(true);
    const created = await f.service.add("Prefers concise responses.", "preference");
    assert.equal(created.content, "Prefers concise responses.");
    assert.equal((await f.service.getState()).items.length, 1);
    assert.equal(f.events.at(-1).eventType, "agent.memory.created");
    assert.equal("content" in f.events.at(-1).payload, false);
    assert.deepEqual(await f.service.remove(created.id), { deleted: true, id: created.id });
    await f.service.add("Uses the current academic year.", "project");
    const disabled = await f.service.setEnabled(false);
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.items.length, 0);
    assert.equal(f.memories.rows.length, 0);
    assert.equal(f.events.at(-1).eventType, "agent.memory.preference.updated");
    assert.equal(f.events.at(-1).payload.deletedCount, 1);
  });
});

test("memory records cannot be read or deleted across tenant or subject boundaries", async () => {
  const f = fixture();
  let memoryId;
  await f.context.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    await f.service.setEnabled(true);
    memoryId = (await f.service.add("Tenant A private preference.", "preference")).id;
  });
  await f.context.run({ tenantId: "tenant-b", subjectId: "user-a" }, async () => {
    assert.deepEqual((await f.service.getState()).items, []);
    await assert.rejects(f.service.remove(memoryId), /unavailable/);
  });
  await f.context.run({ tenantId: "tenant-a", subjectId: "user-b" }, async () => {
    assert.deepEqual((await f.service.getState()).items, []);
    await assert.rejects(f.service.remove(memoryId), /unavailable/);
  });
});

test("memory input and per-owner count are bounded", async () => {
  const f = fixture();
  await f.context.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    await f.service.setEnabled(true);
    await assert.rejects(f.service.add("   "), /Memory content/);
    await assert.rejects(f.service.add("x".repeat(2001)), /Memory content/);
    for (let i = 0; i < 20; i += 1) await f.service.add("memory " + i);
    await assert.rejects(f.service.add("overflow"), /limited to 20/);
  });
});
