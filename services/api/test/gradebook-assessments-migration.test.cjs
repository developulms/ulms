const test = require("node:test");
const assert = require("node:assert/strict");
const { academicGradebookAssessmentsMigration } = require("../dist/database/migrations/0018-academic-gradebook-assessments");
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

test("gradebook assessment migration remains ordered before course offering and resource registry foundations", () => {

  const assessmentIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0018");
  const offeringIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0019");
  assert.ok(assessmentIndex >= 0);
  assert.ok(offeringIndex > assessmentIndex);
  assert.equal(ULMS_MIGRATIONS[assessmentIndex].checksum, academicGradebookAssessmentsMigration.checksum);
});

test("gradebook migration creates a strict tenant-scoped schema and bounded indexes", async () => {
  const database = fakeDatabase();
  await academicGradebookAssessmentsMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_grade_assessments");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.ok(schema.required.includes("courseOfferingId"));
  assert.deepEqual(schema.properties.status.enum, ["draft", "open", "submitted", "approved", "rejected", "published"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_grade_assessment_tenant_offering_id",
    "ix_grade_assessment_tenant_offering_created"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("gradebook migration does not recreate an existing collection", async () => {
  const database = fakeDatabase(true);
  await academicGradebookAssessmentsMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 2);
});
