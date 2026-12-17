const test = require("node:test");
const assert = require("node:assert/strict");
const { agentStreamingPartialResponseMigration } = require("../dist/database/migrations/0048-agent-streaming-partial-response");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("agent streaming partial-response migration follows durable checkpoint schema", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0047");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0048");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, agentStreamingPartialResponseMigration.checksum);
});

test("agent streaming migration preserves bounded checkpoints and permits partial response snapshots", async () => {
  let command;
  const database = {
    listCollections: () => ({ hasNext: async () => true }),
    command: async value => { command = value; }
  };
  await agentStreamingPartialResponseMigration.up(database);
  const checkpoint = command.validator.$jsonSchema.properties.executionCheckpoint;
  assert.equal(checkpoint.properties.partialResponse.bsonType, "string");
  assert.equal(checkpoint.properties.partialResponse.maxLength, 64000);
  assert.equal(checkpoint.properties.finalResponse.maxLength, 64000);
  assert.equal(checkpoint.properties.rounds.maxItems, 4);
});
