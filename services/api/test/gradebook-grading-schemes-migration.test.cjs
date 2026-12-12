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

test("grading scheme migration follows moderation history and is registered by checksum", () => {
  assert.equal(ULMS_MIGRATIONS.at(-1).version, "0024");
  assert.equal(ULMS_MIGRATIONS.at(-1).checksum, academicGradebookGradingSchemesMigration.checksum);
  assert.equal(ULMS_MIGRATIONS.at(-2).version, "0023");
});

test("migration creates a strict tenant-scoped immutable grading scheme collection", async () => {
  const database = fakeDatabase();
  await academicGradebookGradingSchemesMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_grade_schemes");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  for (const field of ["tenantId", "courseOfferingId", "version", "name", "bands", "status", "createdBy", "createdAt", "updatedAt"]) {
    assert.ok(schema.required.includes(field));
  }
  assert.equal(schema.properties.bands.minItems, 2);
  assert.equal(schema.properties.bands.maxItems, 20);
  assert.deepEqual(schema.properties.status.enum, ["draft", "active", "retired"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_grade_scheme_tenant_offering_version",
    "ix_grade_scheme_tenant_offering_status_version",
    "uq_grade_scheme_one_active_per_offering"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
  assert.equal(database.calls.indexes[2].options.unique, true);
  assert.deepEqual(database.calls.indexes[2].options.partialFilterExpression, { status: "active" });
});

test("migration reapplies indexes without recreating an existing collection", async () => {
  const database = fakeDatabase(true);
  await academicGradebookGradingSchemesMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 3);
});
