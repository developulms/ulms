const test = require("node:test");
const assert = require("node:assert/strict");
const { tenantNoticesMigration } = require("../dist/database/migrations/0055-tenant-notices");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("tenant notices migration is registered as version 0055", () => {
  assert.equal(tenantNoticesMigration.version, "0055");
  assert.ok(ULMS_MIGRATIONS.some(migration => migration.version === "0055" && migration.name === "create-tenant-scoped-notice-authoring"));
});

test("tenant notices migration refuses to weaken the transactional outbox prerequisite", async () => {
  const database = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async () => assert.fail("must not create a notice collection without strict outbox")
  };
  await assert.rejects(tenantNoticesMigration.up(database), /strict transactional outbox migration first/);
});

test("tenant notices migration creates strict schema and bounded query indexes", async () => {
  const calls = { collection: null, options: null, indexes: [] };
  const database = {
    listCollections: (filter) => ({ next: async () => filter.name === "outbox_events"
      ? { options: { validator: { $jsonSchema: {} }, validationLevel: "strict", validationAction: "error" } }
      : null }),
    createCollection: async (name, options) => { calls.collection = name; calls.options = options; },
    collection: () => ({ createIndex: async (keys, options) => calls.indexes.push({ keys, options }) })
  };
  await tenantNoticesMigration.up(database);
  assert.equal(calls.collection, "tenant_notices");
  assert.equal(calls.options.validationLevel, "strict");
  assert.equal(calls.options.validationAction, "error");
  assert.equal(calls.options.validator.$jsonSchema.additionalProperties, false);
  assert.deepEqual(calls.indexes.map(index => index.options.name), [
    "ix_tenant_notices_status_updated", "ix_tenant_notices_due_schedule"
  ]);
});
