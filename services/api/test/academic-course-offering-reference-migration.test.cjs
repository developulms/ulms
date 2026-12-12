const test = require("node:test");
const assert = require("node:assert/strict");
const { academicCourseOfferingReferencesMigration } = require("../dist/database/migrations/0019-academic-course-offering-references");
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

test("active course offering reference migration follows the Gradebook and registry foundations", () => {

  const gradebookIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0018");
  const offeringIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0019");
  assert.ok(gradebookIndex >= 0);
  assert.equal(offeringIndex, gradebookIndex + 1);
  assert.equal(ULMS_MIGRATIONS[offeringIndex].checksum, academicCourseOfferingReferencesMigration.checksum);
});

test("course offering reference migration creates a strict tenant-scoped schema and indexes", async () => {
  const database = fakeDatabase();
  await academicCourseOfferingReferencesMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_course_offerings");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.deepEqual(schema.properties.status.enum, ["draft", "active", "closed", "completed", "cancelled"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "ix_course_offering_tenant_status_id",
    "uq_course_offering_tenant_code"
  ]);
  assert.equal(database.calls.indexes[1].options.unique, true);
});

test("course offering reference migration upgrades indexes without recreating the collection", async () => {
  const database = fakeDatabase(true);
  await academicCourseOfferingReferencesMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 2);
});
