const test = require("node:test");
const assert = require("node:assert/strict");
const { platformConfigurationRegistryMigration } = require("../dist/database/migrations/0058-platform-configuration-registry");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");
const strictOutbox = { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } };

test("migration 0058 is registered after tenant staff profiles", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0057");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0058");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, platformConfigurationRegistryMigration.checksum);
});

test("configuration registry enforces strict schema and version/current/history indexes", async () => {
  const collections = new Map([["outbox_events", strictOutbox]]);
  let created;
  const indexes = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async (name, options) => { created = { name, options }; collections.set(name, { options }); },
    collection: () => ({ createIndex: async (keys, options) => indexes.push({ keys, options }) })
  };
  await platformConfigurationRegistryMigration.up(db);
  assert.equal(created.name, "platform_configurations");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.deepEqual(created.options.validator.$jsonSchema.required, ["_id", "scope", "tenantId", "configKey", "revision", "value", "isCurrent", "createdBy", "changeReason", "createdAt"]);
  assert.equal(indexes.length, 3);
  assert.equal(indexes[0].options.unique, true);
  assert.equal(indexes[1].options.unique, true);
  assert.deepEqual(indexes[1].options.partialFilterExpression, { isCurrent: true });
  assert.equal(indexes[2].options.name, "ix_platform_configuration_history");
});

test("migration requires strict outbox foundation and fails closed on schema drift", async () => {
  let created = false;
  const missingOutbox = { listCollections: () => ({ next: async () => null }), createCollection: async () => { created = true; } };
  await assert.rejects(platformConfigurationRegistryMigration.up(missingOutbox), /strict transactional outbox foundation first/i);
  assert.equal(created, false);
  const drifted = {
    listCollections: ({ name }) => ({ next: async () => name === "outbox_events" ? strictOutbox : { options: { validator: {}, validationLevel: "strict", validationAction: "error" } } }),
    createCollection: async () => assert.fail("existing collection must not be recreated"),
    collection: () => ({ createIndex: async () => assert.fail("indexes must not be modified after schema drift") })
  };
  await assert.rejects(platformConfigurationRegistryMigration.up(drifted), /exact strict configuration validator/i);
});
