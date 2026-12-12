const test = require("node:test");
const assert = require("node:assert/strict");
const { academicCoursesMigration } = require("../dist/database/migrations/0027-academic-courses");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase(exists = false) {
  const calls = { created: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ hasNext: async () => exists }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    collection: name => ({ createIndex: async (keys, options) => { calls.indexes.push({ collection: name, keys, options }); } })
  };
}

test("academic course catalog migration follows the existing result-release foundation", () => {
  const releaseIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0026");
  const courseIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0027");
  assert.ok(releaseIndex >= 0);
  assert.equal(courseIndex, releaseIndex + 1);
  assert.equal(ULMS_MIGRATIONS[courseIndex].checksum, academicCoursesMigration.checksum);
});

test("academic course catalog uses strict tenant-scoped schema and unique tenant code", async () => {
  const database = fakeDatabase();
  await academicCoursesMigration.up(database);
  assert.deepEqual(database.calls.created.map(item => item.name), ["academic_courses"]);
  const created = database.calls.created[0];
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.ok(schema.required.includes("code"));
  assert.ok(schema.required.includes("credits"));
  assert.equal(schema.properties.credits.minimum, 0);
  assert.equal(schema.properties.credits.exclusiveMinimum, true);
  assert.equal(schema.properties.credits.maximum, 60);
  assert.deepEqual(schema.properties.status.enum, ["draft", "active", "archived"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_academic_course_tenant_code",
    "ix_academic_course_tenant_status_title",
    "ix_academic_course_department_status"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("academic course migration is safe to rerun", async () => {
  const database = fakeDatabase(true);
  await academicCoursesMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 3);
});
