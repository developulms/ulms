const test = require("node:test");
const assert = require("node:assert/strict");
const { tenantStudentProfilesMigration } = require("../dist/database/migrations/0053-tenant-student-profiles");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");
const strictOutbox = { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } };

test("migration 0053 follows announcement migration 0052", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0052");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0053");
  assert.ok(previous >= 0); assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, tenantStudentProfilesMigration.checksum);
});

test("creates strict tenant student profile storage and unique tenant/student index", async () => {
  const collections = new Map([["outbox_events", strictOutbox]]);
  let created; const indexes = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async (name, options) => { created = { name, options }; collections.set(name, { options }); },
    collection: () => ({ createIndex: async (keys, options) => indexes.push({ keys, options }) })
  };
  await tenantStudentProfilesMigration.up(db);
  assert.equal(created.name, "tenant_student_profiles");
  assert.equal(created.options.validationLevel, "strict"); assert.equal(created.options.validationAction, "error");
  assert.equal(created.options.validator.$jsonSchema.additionalProperties, false);
  assert.equal(indexes.length, 2); assert.equal(indexes[0].options.unique, true);
});

test("requires strict outbox before creating profiles", async () => {
  let created = false;
  const db = { listCollections: () => ({ next: async () => null }), createCollection: async () => { created = true; } };
  await assert.rejects(tenantStudentProfilesMigration.up(db), /strict transactional outbox/);
  assert.equal(created, false);
});

test("fails closed on profile schema drift", async () => {
  const db = {
    listCollections: ({ name }) => ({ next: async () => name === "outbox_events" ? strictOutbox : { options: { validator: {}, validationLevel: "strict", validationAction: "error" } }),
    createCollection: async () => assert.fail("must not recreate existing collection"),
    collection: () => ({ createIndex: async () => assert.fail("must not change indexes after schema drift") })
  };
  await assert.rejects(tenantStudentProfilesMigration.up(db), /schema drift/);
});
