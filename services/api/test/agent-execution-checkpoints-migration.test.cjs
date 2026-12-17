const test = require("node:test");
const assert = require("node:assert/strict");
const { agentExecutionCheckpointsMigration } = require("../dist/database/migrations/0047-agent-execution-checkpoints");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("agent execution checkpoint migration follows the registered migration sequence", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0046");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0047");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, agentExecutionCheckpointsMigration.checksum);
});

test("agent execution checkpoint migration installs a strict bounded checkpoint schema", async () => {
  let command;
  const database = {
    listCollections: () => ({ hasNext: async () => true }),
    command: async value => { command = value; }
  };
  await agentExecutionCheckpointsMigration.up(database);
  assert.equal(command.collMod, "agent_messages");
  assert.equal(command.validationLevel, "strict");
  assert.equal(command.validationAction, "error");
  const checkpoint = command.validator.$jsonSchema.properties.executionCheckpoint;
  assert.deepEqual(checkpoint.required, ["version", "rounds", "updatedAt"]);
  assert.equal(checkpoint.properties.rounds.maxItems, 4);
  assert.equal(checkpoint.properties.rounds.items.properties.toolCalls.maxItems, 8);
  assert.equal(checkpoint.properties.rounds.items.properties.toolResults.maxItems, 8);
  assert.equal(checkpoint.properties.finalResponse.maxLength, 64000);
});
