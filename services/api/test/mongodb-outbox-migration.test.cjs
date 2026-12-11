const test = require("node:test");
const assert = require("node:assert/strict");
const { hardenOutboxValidatorMigration } = require("../dist/database/migrations/0005-outbox-validator");
const { outboxEventsMigration } = require("../dist/database/migrations/0002-transactional-outbox");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function databaseWithOutbox(exists = true) {
  const commands = [];
  return {
    commands,
    listCollections: () => ({ toArray: async () => exists ? [{ name: "outbox_events" }] : [] }),
    command: async (command) => {
      commands.push(command);
      return { ok: 1 };
    },
    collection: () => ({ createIndex: async () => ({}) })
  };
}

test("outbox validator correction is a forward-only migration after the original migration", () => {
  assert.equal(outboxEventsMigration.version, "0002");
  assert.equal(hardenOutboxValidatorMigration.version, "0005");
  assert.equal(ULMS_MIGRATIONS.find((migration) => migration.version === "0002").checksum, outboxEventsMigration.checksum);
  assert.equal(ULMS_MIGRATIONS.find((migration) => migration.version === "0005").version, "0005");
  assert.equal(ULMS_MIGRATIONS.find((migration) => migration.version === "0017").version, "0017");
});

test("outbox validator migration applies strict aligned limits to an existing collection", async () => {
  const database = databaseWithOutbox(true);
  await hardenOutboxValidatorMigration.up(database);

  assert.equal(database.commands.length, 1);
  const command = database.commands[0];
  assert.equal(command.collMod, "outbox_events");
  assert.equal(command.validationLevel, "strict");
  assert.equal(command.validationAction, "error");
  assert.equal(command.validator.$jsonSchema.properties.aggregateType.maxLength, 128);
  assert.equal(command.validator.$jsonSchema.properties.aggregateId.maxLength, 256);
});

test("outbox validator migration fails closed when the expected collection is absent", async () => {
  const database = databaseWithOutbox(false);
  await assert.rejects(
    hardenOutboxValidatorMigration.up(database),
    /must exist before its validator can be upgraded/
  );
  assert.deepEqual(database.commands, []);
});
