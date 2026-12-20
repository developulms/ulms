const test = require("node:test");
const assert = require("node:assert/strict");
const { platformConfigurationRegistryMigration } = require("../dist/database/migrations/0053-platform-configuration-registry");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase() {
  const calls = { created: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ hasNext: async () => false }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    collection: name => ({
      createIndex: async (keys, options) => { calls.indexes.push({ collection: name, keys, options }); }
    })
  };
}

test("platform configuration registry migration is appended after migration 0052", () => {
  const previous = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0052");
  const current = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0053");
  assert.equal(platformConfigurationRegistryMigration.version, "0053");
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, platformConfigurationRegistryMigration.checksum);
});

test("migration creates a strict scoped immutable configuration-version collection", async () => {
  const database = fakeDatabase();
  await platformConfigurationRegistryMigration.up(database);
  assert.deepEqual(database.calls.created.map(entry => entry.name), ["platform_configuration_versions"]);
  const options = database.calls.created[0].options;
  assert.equal(options.validationLevel, "strict");
  assert.equal(options.validationAction, "error");
  const schema = options.validator.$jsonSchema;
  for (const required of ["scope", "tenantId", "key", "version", "value", "isCurrent", "actorId", "reason", "createdAt"]) {
    assert.ok(schema.required.includes(required));
  }
  assert.equal(schema.properties.key.pattern, "^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$");
  assert.equal(schema.properties.version.multipleOf, 1);
  assert.deepEqual(database.calls.indexes.map(entry => entry.options.name), [
    "uq_platform_config_scope_key_version",
    "uq_platform_config_current",
    "ix_platform_config_created_cursor"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
  assert.equal(database.calls.indexes[1].options.unique, true);
  assert.deepEqual(database.calls.indexes[1].options.partialFilterExpression, { isCurrent: true });
});
