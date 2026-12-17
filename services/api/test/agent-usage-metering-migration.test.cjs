const test = require("node:test");
const assert = require("node:assert/strict");
const { agentUsageMeteringMigration } = require("../dist/database/migrations/0049-agent-usage-metering");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("agent usage metering migration follows streaming snapshots in the registered sequence", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0048");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0049");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, agentUsageMeteringMigration.checksum);
});

test("agent usage migration creates strict tenant-scoped records and idempotent timeline indexes", async () => {
  let collectionOptions;
  const indexes = [];
  const database = {
    listCollections: () => ({ hasNext: async () => false }),
    createCollection: async (name, options) => { assert.equal(name, "agent_usage_records"); collectionOptions = options; },
    collection: name => ({
      createIndex: async (keys, options) => { indexes.push({ keys, options }); }
    })
  };
  await agentUsageMeteringMigration.up(database);
  assert.equal(collectionOptions.validationLevel, "strict");
  assert.equal(collectionOptions.validationAction, "error");
  const properties = collectionOptions.validator.$jsonSchema.properties;
  assert.equal(properties.tenantId.maxLength, 128);
  assert.equal(properties.inputTokens.maximum, 1_000_000_000);
  assert.equal(properties.outputTokens.maximum, 1_000_000_000);
  assert.deepEqual(collectionOptions.validator.$jsonSchema.anyOf, [
    { required: ["inputTokens"] },
    { required: ["outputTokens"] },
    { required: ["totalTokens"] }
  ]);
  assert.equal(indexes.length, 2);
  assert.equal(indexes[0].options.unique, true);
  assert.equal(indexes[0].options.name, "uq_agent_usage_message_round");
  assert.equal(indexes[1].options.name, "ix_agent_usage_owner_timeline");
});
