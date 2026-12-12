const test = require("node:test");
const assert = require("node:assert/strict");
const { academicGradebookGradingSchemesMigration } = require("../dist/database/migrations/0024-gradebook-grading-schemes");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase(exists = false) {
  const calls = { created: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ hasNext: async () => exists }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    collection: () => ({ createIndex: async (keys, options) => { calls.indexes.push({ keys, options }); } })
  };
}

test("grading scheme migration follows moderation history and is registered as version 0024", () => {
  const moderationIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0023");
  const schemeIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0024");
  const snapshotIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0025");
  assert.ok(moderationIndex >= 0);
  assert.equal(schemeIndex, moderationIndex + 1);
  assert.equal(snapshotIndex, schemeIndex + 1);
  assert.equal(ULMS_MIGRATIONS[schemeIndex].checksum, academicGradebookGradingSchemesMigration.checksum);
});

test("migration creates a strict tenant-scoped immutable grading scheme collection", async () => {
  const database = fakeDatabase();
  await academicGradebookGradingSchemesMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_gradebook_grading_schemes");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  for (const field of ["_id", "tenantId", "courseOfferingId", "version", "name", "bands", "status", "createdBy", "updatedBy", "createdAt", "updatedAt"]) {
    assert.ok(schema.required.includes(field));
  }
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(schema.properties.status.enum, ["draft", "active", "retired"]);
  assert.deepEqual(schema.properties.bands.items.required, ["grade", "minimumPercentage", "gradePoint"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_gradebook_scheme_tenant_offering_version",
    "ix_gradebook_scheme_tenant_offering_status_version",
    "uq_gradebook_scheme_single_active"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
  assert.deepEqual(database.calls.indexes[2].options.partialFilterExpression, { status: "active" });
});

test("migration reapplies indexes without recreating an existing collection", async () => {
  const database = fakeDatabase(true);
  await academicGradebookGradingSchemesMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 3);
});
