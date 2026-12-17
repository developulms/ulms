const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("agent memory migration registers strict consent and memory validators with retention indexes", () => {
  const root = path.join(__dirname, "../src");
  const registry = fs.readFileSync(path.join(root, "database/migrations/registry.ts"), "utf8");
  const migration = fs.readFileSync(path.join(root, "database/migrations/0044-agent-opt-in-memory.ts"), "utf8");
  assert.match(registry, /agentOptInMemoryMigration/);
  assert.match(migration, /version: "0044"/);
  assert.match(migration, /agent_memory_preferences/);
  assert.match(migration, /agent_memories/);
  assert.match(migration, /additionalProperties: false/);
  assert.match(migration, /unique: true/);
  assert.match(migration, /expireAfterSeconds: 0/);
  assert.match(migration, /memoryRevision: \{ bsonType: "int"/);
});

test("agent requester status index migration is registered and tenant/requester scoped", () => {
  const root = path.join(__dirname, "../src");
  const registry = fs.readFileSync(path.join(root, "database/migrations/registry.ts"), "utf8");
  const migration = fs.readFileSync(path.join(root, "database/migrations/0045-agent-approval-requester-index.ts"), "utf8");
  assert.match(registry, /agentApprovalRequesterIndexMigration/);
  assert.match(migration, /version: "0045"/);
  assert.match(migration, /tenantId: 1, requesterId: 1, createdAt: -1, _id: -1/);
});
