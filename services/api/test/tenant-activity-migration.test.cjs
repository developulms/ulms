const test = require("node:test");
const assert = require("node:assert/strict");
const { tenantActivityEventsMigration } = require("../dist/database/migrations/0039-tenant-activity-events");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("migration 0039 follows student identity links and is registered", () => {
  const previous = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0038");
  const current = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0039");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, tenantActivityEventsMigration.checksum);
});

test("migration creates a strict tenant and subject activity collection with bounded timeline indexes", async () => {
  const commands = [];
  const indexes = [];
  let created;
  const collection = { createIndex: async (keys, options) => { indexes.push({ keys, options }); } };
  const database = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async (name, options) => { created = { name, options }; },
    collection: () => collection,
    command: async command => { commands.push(command); }
  };
  await tenantActivityEventsMigration.up(database);
  assert.equal(created.name, "tenant_activity_events");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.equal(created.options.validator.$jsonSchema.additionalProperties, false);
  assert.deepEqual(created.options.validator.$jsonSchema.required, [
    "_id", "tenantId", "subjectId", "eventType", "aggregateType", "aggregateId", "occurredAt"
  ]);
  assert.equal(indexes.length, 2);
  assert.equal(indexes[0].options.name, "ix_tenant_activity_subject_timeline");
  assert.equal(indexes[1].options.unique, true);
});

test("migration hardens an existing collection instead of silently skipping validation", async () => {
  const commands = [];
  const indexes = [];
  const database = {
    listCollections: () => ({ next: async () => ({ name: "tenant_activity_events" }) }),
    createCollection: async () => assert.fail("existing collection must not be recreated"),
    collection: () => ({ createIndex: async (...args) => { indexes.push(args); } }),
    command: async command => { commands.push(command); }
  };
  await tenantActivityEventsMigration.up(database);
  assert.equal(commands.length, 1);
  assert.equal(commands[0].collMod, "tenant_activity_events");
  assert.equal(commands[0].validationLevel, "strict");
  assert.equal(indexes.length, 2);
});
