const test = require("node:test");
const assert = require("node:assert/strict");
const { tenantNotificationsMigration } = require("../dist/database/migrations/0051-tenant-notifications");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

const strictOutbox = { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } };

test("migration 0051 is registered after platform hosting grant permission migration", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0050");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0051");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, tenantNotificationsMigration.checksum);
});

test("notification collection has strict schema and recipient inbox indexes", async () => {
  const collections = new Map([["outbox_events", strictOutbox]]);
  let created;
  const indexes = [];
  const collection = { createIndex: async (keys, options) => indexes.push({ keys, options }) };
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async (name, options) => { created = { name, options }; collections.set(name, { options }); },
    collection: () => collection,
    command: async () => assert.fail("existing collection must not be modified")
  };
  await tenantNotificationsMigration.up(db);
  assert.equal(created.name, "tenant_notifications");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.equal(created.options.validator.$jsonSchema.additionalProperties, false);
  assert.deepEqual(created.options.validator.$jsonSchema.required, [
    "_id", "tenantId", "recipientSubjectId", "senderSubjectId", "title", "body", "category", "createdAt", "readAt"
  ]);
  assert.equal(indexes.length, 2);
  assert.equal(indexes[0].options.name, "ix_tenant_notification_inbox");
  assert.equal(indexes[1].options.name, "ix_tenant_notification_unread");
});

test("migration requires the strict outbox foundation before creating notification storage", async () => {
  let created = false;
  const db = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async () => { created = true; },
  };
  await assert.rejects(tenantNotificationsMigration.up(db), /strict transactional outbox migration first/i);
  assert.equal(created, false);
});

test("migration fails closed when an existing notification validator has drifted", async () => {
  const db = {
    listCollections: ({ name }) => ({ next: async () => name === "outbox_events" ? strictOutbox : {
      options: { validator: {}, validationLevel: "strict", validationAction: "error" }
    } }),
    createCollection: async () => assert.fail("existing collection must not be recreated"),
    collection: () => ({ createIndex: async () => assert.fail("indexes must not be changed after schema drift") }),
    command: async () => assert.fail("existing validator must not be overwritten")
  };
  await assert.rejects(tenantNotificationsMigration.up(db), /exact strict notification validator/i);
});
