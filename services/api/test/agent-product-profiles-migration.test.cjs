const test = require("node:test");
const assert = require("node:assert/strict");
const { agentProductProfilesMigration } = require("../dist/database/migrations/0070-agent-product-profiles");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("AI product profile migration follows the finance migrations in the registered sequence", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0069");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0070");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, agentProductProfilesMigration.checksum);
});

test("AI product profile migration extends the strict conversation validator without requiring a product id", async () => {
  let command;
  const indexes = [];
  const database = {
    listCollections: () => ({ next: async () => ({ name: "agent_conversations" }) }),
    command: async value => { command = value; },
    collection: name => ({ createIndex: async (keys, options) => indexes.push({ name, keys, options }) })
  };
  await agentProductProfilesMigration.up(database);
  assert.equal(command.collMod, "agent_conversations");
  assert.equal(command.validationLevel, "strict");
  assert.equal(command.validationAction, "error");
  const schema = command.validator.$jsonSchema;
  assert.equal(schema.additionalProperties, false);
  assert.ok(!schema.required.includes("productId"));
  assert.deepEqual(schema.properties.productId.enum, [
    "lecturer", "curriculum", "assessment", "admissions", "matching",
    "essay", "career", "support", "research", "institutional"
  ]);
  assert.equal(indexes[0].options.name, "ix_agent_conversations_product_timeline");
});
