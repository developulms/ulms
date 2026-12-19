const test = require("node:test");
const assert = require("node:assert/strict");
const { tenantNotificationsMigration } = require("../dist/database/migrations/0051-tenant-notifications");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("migration 0051 is registered after platform hosting grant permission migration", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0050");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0051");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, tenantNotificationsMigration.checksum);
});

test("notification collection has strict schema and recipient inbox indexes", async () => {
  let created;
  const indexes = [];
  const collection = { createIndex: async (keys, options) => indexes.push({ keys, options }) };
  const db = {
    listCollections: () => ({ hasNext: async () => false }),
    createCollection: async (name, options) => { created = { name, options }; },
    collection: () => collection,
    command: async () => assert.fail("new collection should not be modified")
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

test("migration hardens an existing notification collection", async () => {
  const commands = [];
  const db = {
    listCollections: () => ({ hasNext: async () => true }),
    createCollection: async () => assert.fail("existing collection must not be recreated"),
    collection: () => ({ createIndex: async () => undefined }),
    command: async command => commands.push(command)
  };
  await tenantNotificationsMigration.up(db);
  assert.equal(commands.length, 1);
  assert.equal(commands[0].collMod, "tenant_notifications");
  assert.equal(commands[0].validationLevel, "strict");
});
