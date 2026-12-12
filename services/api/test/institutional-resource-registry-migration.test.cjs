const test = require("node:test");
const assert = require("node:assert/strict");
const { institutionalResourceRegistryMigration } = require("../dist/database/migrations/0020-institutional-resource-registry");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase(exists = false) {
  const calls = { created: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ hasNext: async () => exists }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    collection: () => ({ createIndex: async (keys, options) => { calls.indexes.push({ keys, options }); } })
  };
}

test("institutional resource registry is registered after Gradebook foundations", () => {

  const offeringIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0019");
  const registryIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0020");
  const identityIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0021");
  assert.ok(offeringIndex >= 0);
  assert.equal(registryIndex, offeringIndex + 1);
  assert.equal(identityIndex, registryIndex + 1);
  assert.equal(ULMS_MIGRATIONS[registryIndex].checksum, institutionalResourceRegistryMigration.checksum);
});

test("registry migration creates strict tenant-scoped schema including student and enrollment resources", async () => {
  const database = fakeDatabase();
  await institutionalResourceRegistryMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "tenant_resource_registry");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.ok(schema.required.includes("resourceType"));
  assert.ok(schema.required.includes("resourceId"));
  assert.ok(schema.properties.resourceType.enum.includes("student"));
  assert.ok(schema.properties.resourceType.enum.includes("enrollment"));
  assert.ok(schema.properties.parentResourceId);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_tenant_resource_type_id",
    "ix_tenant_resource_type_status_name",
    "ix_tenant_resource_parent_type_status"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("registry migration is safe to rerun when collection already exists", async () => {
  const database = fakeDatabase(true);
  await institutionalResourceRegistryMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 3);
});
