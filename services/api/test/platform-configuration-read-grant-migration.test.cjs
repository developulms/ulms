const test = require("node:test");
const assert = require("node:assert/strict");
const { platformConfigurationReadGrantMigration } = require("../dist/database/migrations/0054-platform-configuration-read-grant");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("configuration read grant migration follows configuration registry migration", () => {
  const previous = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0053");
  const current = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0054");
  assert.equal(platformConfigurationReadGrantMigration.version, "0054");
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, platformConfigurationReadGrantMigration.checksum);
});

test("migration extends the strict platform grant validator with read-only configuration permission", async () => {
  let command;
  const database = {
    listCollections: () => ({ hasNext: async () => true }),
    command: async value => { command = value; }
  };
  await platformConfigurationReadGrantMigration.up(database);
  assert.equal(command.collMod, "platform_admin_grants");
  assert.equal(command.validationLevel, "strict");
  assert.equal(command.validationAction, "error");
  assert.ok(command.validator.$jsonSchema.properties.permission.enum.includes("platform.configuration.read"));
  assert.ok(command.validator.$jsonSchema.properties.permission.enum.includes("platform.configuration.manage"));
});

test("migration fails closed when the platform grant collection is missing", async () => {
  const database = { listCollections: () => ({ hasNext: async () => false }) };
  await assert.rejects(() => platformConfigurationReadGrantMigration.up(database), /requires platform_admin_grants/);
});
