const test = require("node:test");
const assert = require("node:assert/strict");
const { communicationPreferencesMigration } = require("../dist/database/migrations/0053-communication-preferences");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");
const outbox = { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } };

test("migration 0053 is registered after 0052", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0052");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0053");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, communicationPreferencesMigration.checksum);
});

test("creates strict preference schema and unique tenant-subject index", async () => {
  const collections = new Map([["outbox_events", outbox]]);
  let created;
  const indexes = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async (name, options) => { created = { name, options }; collections.set(name, { options }); },
    collection: () => ({ createIndex: async (keys, options) => indexes.push({ keys, options }) })
  };
  await communicationPreferencesMigration.up(db);
  assert.equal(created.name, "tenant_communication_preferences");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.equal(created.options.validator.$jsonSchema.additionalProperties, false);
  assert.deepEqual(indexes[0].keys, { tenantId: 1, subjectId: 1 });
  assert.equal(indexes[0].options.unique, true);
});

test("fails closed if the outbox foundation is absent", async () => {
  let created = false;
  const db = { listCollections: () => ({ next: async () => null }), createCollection: async () => { created = true; } };
  await assert.rejects(communicationPreferencesMigration.up(db), /strict transactional outbox/);
  assert.equal(created, false);
});

test("does not overwrite an existing collection with validator drift", async () => {
  const db = {
    listCollections: ({ name }) => ({ next: async () => name === "outbox_events" ? outbox : {
      options: { validator: {}, validationLevel: "strict", validationAction: "error" }
    } }),
    createCollection: async () => assert.fail("must not recreate"),
    collection: () => ({ createIndex: async () => assert.fail("must not add indexes after drift") })
  };
  await assert.rejects(communicationPreferencesMigration.up(db), /exact strict validator/);
});
