const test = require("node:test");
const assert = require("node:assert/strict");
const { AgentWorkerMemoryService } = require("../dist/agent/agent-worker-memory.service");

function fixture(rows, connected = true) {
  let query;
  let options;
  let sort;
  let limit;
  const mongo = {
    isConnected: connected,
    db: {
      collection(name) {
        assert.equal(name, "agent_memories");
        return {
          find(filter, findOptions) {
            query = filter;
            options = findOptions;
            return {
              sort(value) { sort = value; return this; },
              limit(value) { limit = value; return this; },
              async toArray() { return rows; }
            };
          }
        };
      }
    }
  };
  return { service: new AgentWorkerMemoryService(mongo), get query() { return query; }, get options() { return options; }, get sort() { return sort; }, get limit() { return limit; } };
}

test("worker retrieves only unexpired active memories for the exact tenant and owner", async () => {
  const f = fixture([{
    _id: "memory-1",
    tenantId: "tenant-a",
    ownerId: "user-a",
    category: "preference",
    title: "Answer style",
    content: "Prefer concise explanations.",
    status: "active",
    updatedAt: new Date("2026-12-17T10:00:00.000Z")
  }]);
  const result = await f.service.listForOwner("tenant-a", "user-a");
  assert.equal(result.length, 1);
  assert.deepEqual(f.query.tenantId, "tenant-a");
  assert.deepEqual(f.query.ownerId, "user-a");
  assert.equal(f.query.status, "active");
  assert.ok(f.query.expiresAt.$gt instanceof Date);
  assert.equal(f.options.maxTimeMS, 5000);
  assert.deepEqual(f.sort, { updatedAt: -1, _id: -1 });
  assert.equal(f.limit, 20);
});

test("worker ignores unsupported memory records and enforces aggregate context budget", async () => {
  const rows = [
    { _id: "memory-1", category: "preference", title: "A", content: "a".repeat(3000), updatedAt: new Date() },
    { _id: "memory-2", category: "project_context", title: "B", content: "b".repeat(3000), updatedAt: new Date() },
    { _id: "memory-3", category: "secret", title: "C", content: "not allowed", updatedAt: new Date() }
  ];
  const f = fixture(rows);
  const result = await f.service.listForOwner("tenant-a", "user-a");
  assert.equal(result.length, 1);
  assert.equal(result[0].id, "memory-1");
});

test("worker memory service returns no context when its dedicated database is unavailable", async () => {
  const f = fixture([], false);
  assert.deepEqual(await f.service.listForOwner("tenant-a", "user-a"), []);
});
