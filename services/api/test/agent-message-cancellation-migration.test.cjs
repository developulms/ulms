const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("agent message cancellation migration is registered and updates strict validator fields", () => {
  const root = path.join(__dirname, "../src");
  const registry = fs.readFileSync(path.join(root, "database/migrations/registry.ts"), "utf8");
  const migration = fs.readFileSync(path.join(root, "database/migrations/0042-agent-message-cancellation.ts"), "utf8");
  assert.match(registry, /agentMessageCancellationMigration/);
  assert.match(migration, /version: "0042"/);
  assert.match(migration, /"cancelled"/);
  assert.match(migration, /cancelledAt: \{ bsonType: "date" \}/);
  assert.match(migration, /"cancelled_by_user"/);
  assert.match(migration, /collMod: "agent_messages"/);
  assert.match(migration, /additionalProperties: false/);
});
