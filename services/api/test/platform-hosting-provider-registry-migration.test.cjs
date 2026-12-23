const test = require("node:test");
const assert = require("node:assert/strict");
const { platformHostingProviderRegistryMigration } = require("../dist/database/migrations/0058-platform-hosting-provider-registry");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase(existing = null) {
  const calls = { created: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ next: async () => existing }),
    createCollection: async (name, options) => calls.created.push({ name, options }),
    collection: name => ({
      createIndex: async (keys, options) => calls.indexes.push({ name, keys, options })
    })
  };
}

test("hosting provider registry migration is registered after migration 0057", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0057");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0058");
  assert.equal(platformHostingProviderRegistryMigration.version, "0058");
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, platformHostingProviderRegistryMigration.checksum);
});

test("migration creates a strict provider manifest collection and bounded indexes", async () => {
  const database = fakeDatabase();
  await platformHostingProviderRegistryMigration.up(database);
  assert.equal(database.calls.created.length, 1);
  const collection = database.calls.created[0];
  assert.equal(collection.name, "platform_hosting_providers");
  assert.equal(collection.options.validationLevel, "strict");
  assert.equal(collection.options.validationAction, "error");
  const schema = collection.options.validator.$jsonSchema;
  assert.equal(schema.additionalProperties, false);
  assert.ok(schema.required.includes("credentialRef"));
  assert.equal(schema.properties.credentialRef.pattern, "^(vault|secret)://[A-Za-z0-9][A-Za-z0-9._/-]{0,190}$");
  assert.deepEqual(database.calls.indexes.map(item => item.options.name), [
    "uq_platform_hosting_provider_id",
    "ix_platform_hosting_provider_inventory"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("migration fails closed when an existing provider collection has validator drift", async () => {
  const database = fakeDatabase({
    options: { validationLevel: "strict", validationAction: "error", validator: { drifted: true } }
  });
  await assert.rejects(
    platformHostingProviderRegistryMigration.up(database),
    /exact strict validator/
  );
  assert.equal(database.calls.indexes.length, 0);
});
