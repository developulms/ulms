const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("agent memory migration is registered with owner-scope and expiry indexes", () => {
  const root = path.join(__dirname, "../src");
  const registry = fs.readFileSync(path.join(root, "database/migrations/registry.ts"), "utf8");
  const migration = fs.readFileSync(path.join(root, "database/migrations/0044-agent-memories.ts"), "utf8");
  assert.match(registry, /agentMemoriesMigration/);
  assert.match(migration, /version: "0044"/);
  assert.match(migration, /tenantId/);
  assert.match(migration, /ownerId/);
  assert.match(migration, /preference/);
  assert.match(migration, /project_context/);
  assert.match(migration, /expireAfterSeconds: 0/);
  assert.match(migration, /ix_agent_memories_owner_scope/);
});

test("agent worker can read saved memory but receives no write grants", () => {
  const role = fs.readFileSync(path.join(__dirname, "../../../infra/mongodb/agent-worker-role.js"), "utf8");
  assert.match(role, /collection: "agent_memories", actions: \["find"\]/);
  assert.doesNotMatch(role, /collection: "agent_memories"[^\n]*\["find", "insert"/);
});
