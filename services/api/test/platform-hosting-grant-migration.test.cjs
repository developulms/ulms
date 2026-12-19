const test = require("node:test");
const assert = require("node:assert/strict");
const { platformAdminGrantInventoryMigration } = require("../dist/database/migrations/0032-platform-admin-grants-and-audit");
const { platformHostingGrantPermissionMigration } = require("../dist/database/migrations/0050-platform-hosting-grant-permission");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase() {
  const collections = new Map();
  const commands = [];
  return {
    collections,
    commands,
    listCollections: filter => ({ next: async () => {
      const options = collections.get(filter.name);
      return options ? { options } : null;
    }}),
    createCollection: async (name, options) => { collections.set(name, options); },
    command: async command => {
      commands.push(command);
      collections.set(command.collMod, {
        validator: command.validator,
        validationLevel: command.validationLevel,
        validationAction: command.validationAction
      });
    },
    collection: () => ({ createIndex: async () => undefined })
  };
}

test("hosting grant permission migration is the next registered migration after 0049", () => {
  const previous = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0049");
  const current = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0050");
  assert.equal(platformHostingGrantPermissionMigration.version, "0050");
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, platformHostingGrantPermissionMigration.checksum);
});

test("migration preserves strict grant validation and adds the hosting permission", async () => {
  const database = fakeDatabase();
  await platformAdminGrantInventoryMigration.up(database);
  await platformHostingGrantPermissionMigration.up(database);
  const grantCollection = database.collections.get("platform_admin_grants");
  const schema = grantCollection.validator.$jsonSchema;
  assert.equal(grantCollection.validationLevel, "strict");
  assert.equal(grantCollection.validationAction, "error");
  assert.ok(schema.properties.permission.enum.includes("platform.hosting.manage"));
  assert.ok(schema.properties.permission.enum.includes("platform.grant.manage"));
  assert.equal(database.commands.length, 1);
  assert.equal(database.commands[0].collMod, "platform_admin_grants");
});

test("migration fails closed when the established grant validator is absent", async () => {
  const database = fakeDatabase();
  await assert.rejects(platformHostingGrantPermissionMigration.up(database), /existing strict platform-admin grant validator/);
});
