const test = require("node:test");
const assert = require("node:assert/strict");
const { agentApprovalExecutionMigration } = require("../dist/database/migrations/0071-agent-approval-execution");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("approval execution migration follows the registered AI product profiles migration", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0070");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0071");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, agentApprovalExecutionMigration.checksum);
});

test("approval execution migration extends the strict approval validator without requiring execution fields", async () => {
  let command;
  const database = {
    listCollections: () => ({ hasNext: async () => true }),
    command: async value => { command = value; }
  };
  await agentApprovalExecutionMigration.up(database);
  assert.equal(command.collMod, "agent_approvals");
  assert.equal(command.validationLevel, "strict");
  assert.equal(command.validationAction, "error");
  const schema = command.validator.$jsonSchema;
  assert.equal(schema.additionalProperties, false);
  assert.ok(schema.properties.status.enum.includes("EXECUTED"));
  assert.deepEqual(schema.properties.executedAt, { bsonType: "date" });
  assert.deepEqual(schema.properties.executedResourceId, { bsonType: "string", minLength: 1, maxLength: 128 });
  assert.ok(!schema.required.includes("executedAt"));
  assert.ok(!schema.required.includes("executedResourceId"));
  assert.ok(schema.required.includes("actionPayload"));
});

test("approval execution migration creates the collection with the strict updated validator when absent", async () => {
  let created;
  const database = {
    listCollections: () => ({ hasNext: async () => false }),
    createCollection: async (name, options) => { created = { name, options }; }
  };
  await agentApprovalExecutionMigration.up(database);
  assert.equal(created.name, "agent_approvals");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.ok(created.options.validator.$jsonSchema.properties.status.enum.includes("EXECUTED"));
});
