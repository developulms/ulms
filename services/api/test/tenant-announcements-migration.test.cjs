const test = require("node:test");
const assert = require("node:assert/strict");
const { tenantAnnouncementsMigration } = require("../dist/database/migrations/0056-tenant-announcements");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

const strictOutbox = { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } };

test("migration 0056 is registered after existing mainline migrations", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0051");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0056");
  assert.ok(previous >= 0);
  const studentProfiles = ULMS_MIGRATIONS.findIndex(item => item.version === "0055");
  assert.ok(current > previous);
  assert.equal(current, studentProfiles + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, tenantAnnouncementsMigration.checksum);
});

test("announcement collection is created with strict schema and tenant-oriented indexes", async () => {
  const collections = new Map([["outbox_events", strictOutbox]]);
  let created;
  const indexes = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async (name, options) => { created = { name, options }; collections.set(name, { options }); },
    collection: () => ({ createIndex: async (keys, options) => indexes.push({ keys, options }) })
  };
  await tenantAnnouncementsMigration.up(db);
  assert.equal(created.name, "tenant_announcements");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.equal(created.options.validator.$jsonSchema.additionalProperties, false);
  assert.deepEqual(created.options.validator.$jsonSchema.properties.audience.items.properties.kind.enum, ["TENANT", "ROLE", "COHORT", "USER", "DEPARTMENT", "CAMPUS"]);
  assert.deepEqual(created.options.validator.$jsonSchema.required, [
    "_id", "tenantId", "title", "body", "visibility", "audience", "status", "version",
    "createdBy", "createdAt", "updatedAt", "publishAt", "publishedAt", "withdrawnAt"
  ]);
  assert.equal(indexes.length, 2);
  assert.equal(indexes[0].options.name, "ix_tenant_announcement_status");
  assert.equal(indexes[1].options.name, "ix_tenant_announcement_author");
});

test("announcement migration requires strict transactional outbox foundation", async () => {
  let created = false;
  const db = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async () => { created = true; }
  };
  await assert.rejects(tenantAnnouncementsMigration.up(db), /strict transactional outbox migration first/i);
  assert.equal(created, false);
});

test("announcement migration fails closed on existing schema drift", async () => {
  const db = {
    listCollections: ({ name }) => ({ next: async () => name === "outbox_events" ? strictOutbox : {
      options: { validator: {}, validationLevel: "strict", validationAction: "error" }
    } }),
    createCollection: async () => assert.fail("existing collection must not be recreated"),
    collection: () => ({ createIndex: async () => assert.fail("indexes must not change after schema drift") })
  };
  await assert.rejects(tenantAnnouncementsMigration.up(db), /schema drift/i);
});
