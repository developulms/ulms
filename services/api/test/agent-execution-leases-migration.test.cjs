const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("agent execution lease migration is registered and validates bounded lease fields", () => {
  const root = path.join(__dirname, "../src");
  const registry = fs.readFileSync(path.join(root, "database/migrations/registry.ts"), "utf8");
  const migration = fs.readFileSync(path.join(root, "database/migrations/0041-agent-execution-leases.ts"), "utf8");
  assert.match(registry, /agentExecutionLeasesMigration/);
  assert.match(migration, /version: "0041"/);
  assert.match(migration, /executionId: \{ bsonType: "string"/);
  assert.match(migration, /leaseOwner: \{ bsonType: "string"/);
  assert.match(migration, /leaseUntil: \{ bsonType: "date"/);
  assert.match(migration, /provider_unconfigured/);
  assert.match(migration, /partialFilterExpression: \{ status: "processing" \}/);
});

test("agent worker role is collection-scoped and grants no delete or platform-wide access", () => {
  const role = fs.readFileSync(path.join(__dirname, "../../../infra/mongodb/agent-worker-role.js"), "utf8");
  assert.match(role, /collection: "agent_conversations"/);
  assert.match(role, /collection: "agent_messages"/);
  assert.match(role, /actions: \["find", "update"\]/);
  assert.match(role, /actions: \["find", "insert", "update"\]/);
  assert.doesNotMatch(role, /anyResource|readWriteAnyDatabase|remove|delete/);
});
