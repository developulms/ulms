const test = require("node:test");
const assert = require("node:assert/strict");
const { libraryCatalogMigration } = require("../dist/database/migrations/0054-library-catalog");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("migration 0054 follows communication preferences and is registered", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0053");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0054");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, libraryCatalogMigration.checksum);
});

test("migration creates a strict tenant catalog and indexes", async () => {
  const collections = new Map([["outbox_events", { options: { validator: { $jsonSchema: {} }, validationLevel: "strict", validationAction: "error" } }]]);
  let created;
  const indexes = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async (name, options) => { created = { name, options }; collections.set(name, { options }); },
    collection: () => ({ createIndex: async (keys, options) => indexes.push({ keys, options }) })
  };
  await libraryCatalogMigration.up(db);
  assert.equal(created.name, "library_catalog");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.equal(created.options.validator.$jsonSchema.additionalProperties, false);
  assert.deepEqual(created.options.validator.$jsonSchema.required, [
    "_id", "tenantId", "accessionNumber", "title", "creators", "materialType", "subjects", "status",
    "createdBy", "updatedBy", "createdAt", "updatedAt"
  ]);
  assert.equal(indexes.length, 3);
  assert.equal(indexes[0].options.unique, true);
});

test("migration fails closed without strict transactional outbox", async () => {
  let created = false;
  const db = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async () => { created = true; }
  };
  await assert.rejects(libraryCatalogMigration.up(db), /strict transactional outbox/i);
  assert.equal(created, false);
});

test("migration refuses an existing collection with a different validator", async () => {
  const db = {
    listCollections: ({ name }) => ({ next: async () => name === "outbox_events"
      ? { options: { validator: { $jsonSchema: {} }, validationLevel: "strict", validationAction: "error" } }
      : { options: { validator: {}, validationLevel: "strict", validationAction: "error" } } }),
    createCollection: async () => assert.fail("must not recreate an existing collection"),
    collection: () => ({ createIndex: async () => assert.fail("must not alter indexes after schema drift") })
  };
  await assert.rejects(libraryCatalogMigration.up(db), /strict validation|refusing implicit modification/i);
});
