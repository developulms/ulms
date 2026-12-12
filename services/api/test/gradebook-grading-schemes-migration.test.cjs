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

test("versioned grading scheme migration follows immutable moderation history migration", () => {
  assert.equal(ULMS_MIGRATIONS.at(-1).version, "0024");
  assert.equal(ULMS_MIGRATIONS.at(-1).checksum, academicGradebookGradingSchemesMigration.checksum);
  assert.equal(ULMS_MIGRATIONS.at(-2).version, "0023");
});

test("migration creates a strict tenant-scoped immutable grading scheme collection", async () => {
  const database = fakeDatabase();
  await academicGradebookGradingSchemesMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_gradebook_grading_schemes");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  for (const field of ["_id", "tenantId", "courseOfferingId", "version", "name", "bands", "status", "createdBy", "createdAt", "updatedAt"]) {
    assert.ok(schema.required.includes(field));
  }
  assert.deepEqual(schema.properties.status.enum, ["draft", "active", "retired"]);
  assert.equal(schema.properties.bands.minItems, 2);
  assert.equal(schema.properties.bands.maxItems, 20);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_gradebook_scheme_tenant_offering_version",
    "uq_gradebook_scheme_tenant_offering_active",
    "ix_gradebook_scheme_tenant_offering_versions"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
  assert.equal(database.calls.indexes[1].options.unique, true);
  assert.deepEqual(database.calls.indexes[1].options.partialFilterExpression, { status: "active" });
});

test("grading scheme migration reapplies indexes without recreating the collection", async () => {
  const database = fakeDatabase(true);
  await academicGradebookGradingSchemesMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 3);
});
