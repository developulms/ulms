const test = require("node:test");
const assert = require("node:assert/strict");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");
const { tenantStaffProfilesMigration } = require("../dist/database/migrations/0057-tenant-staff-profiles");
const strictOutbox = { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } };
test("registers migration 0057 after tenant announcements", () => {
 const versions = ULMS_MIGRATIONS.map(item => item.version);
 const index = versions.indexOf("0057");
 assert.ok(index >= 0);
 assert.equal(ULMS_MIGRATIONS[index], tenantStaffProfilesMigration);
 assert.equal(versions[index - 1], "0056");
});
test("creates strict tenant staff profile schema and unique tenant/idempotency indexes", async () => {
 let created; const indexes = [];
 const db = {
  listCollections: ({ name }) => ({ next: async () => name === "outbox_events" ? strictOutbox : null }),
  createCollection: async (name, options) => { created = { name, options }; },
  collection: () => ({ createIndex: async (keys, options) => indexes.push({ keys, options }) })
 };
 await tenantStaffProfilesMigration.up(db);
 assert.equal(created.name, "tenant_staff_profiles");
 assert.equal(created.options.validationLevel, "strict");
 assert.equal(created.options.validationAction, "error");
 assert.equal(created.options.validator.$jsonSchema.additionalProperties, false);
 assert.ok(created.options.validator.$jsonSchema.required.includes("tenantId"));
 assert.ok(created.options.validator.$jsonSchema.required.includes("staffId"));
 assert.ok(created.options.validator.$jsonSchema.required.includes("lastCommandHash"));
 assert.deepEqual(indexes.map(item => item.options.name), ["uq_tenant_staff_profile","uq_tenant_staff_profile_request","ix_tenant_staff_profile_updated"]);
 assert.equal(indexes[0].options.unique, true);
 assert.equal(indexes[1].options.unique, true);
});
test("requires strict outbox foundation before creating staff profiles", async () => {
 let created = false;
 const db = { listCollections: () => ({ next: async () => null }), createCollection: async () => { created = true; } };
 await assert.rejects(tenantStaffProfilesMigration.up(db), /strict transactional outbox migration first/i);
 assert.equal(created, false);
});
test("fails closed on staff profile schema drift before index changes", async () => {
 let indexAttempted = false;
 const existing = { options: { validator: {}, validationLevel: "strict", validationAction: "error" } };
 const db = { listCollections: ({ name }) => ({ next: async () => name === "outbox_events" ? strictOutbox : existing }),
  createCollection: async () => assert.fail("must not recreate existing collection"),
  collection: () => ({ createIndex: async () => { indexAttempted = true; } }) };
 await assert.rejects(tenantStaffProfilesMigration.up(db), /schema drift/i);
 assert.equal(indexAttempted, false);
});
