const test = require("node:test");
const assert = require("node:assert/strict");
const { academicProgramsAndCurriculaMigration } = require("../dist/database/migrations/0028-academic-programs-and-curricula");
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

test("program and curriculum migration follows the course catalog migration", () => {
  const courseIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0027");
  const curriculumIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0028");
  assert.ok(courseIndex >= 0);
  assert.equal(curriculumIndex, courseIndex + 1);
  assert.equal(ULMS_MIGRATIONS[curriculumIndex].checksum, academicProgramsAndCurriculaMigration.checksum);
});

test("program and curriculum collections use strict tenant-scoped schemas and lifecycle indexes", async () => {
  const database = fakeDatabase();
  await academicProgramsAndCurriculaMigration.up(database);
  assert.deepEqual(database.calls.created.map(item => item.name), ["academic_programs", "academic_curriculum_versions"]);
  const [programs, curricula] = database.calls.created;
  assert.equal(programs.options.validationLevel, "strict");
  assert.equal(programs.options.validationAction, "error");
  assert.ok(programs.options.validator.$jsonSchema.required.includes("tenantId"));
  assert.ok(programs.options.validator.$jsonSchema.required.includes("curriculumGuardRevision"));
  assert.deepEqual(programs.options.validator.$jsonSchema.properties.status.enum, ["draft", "active", "archived"]);
  assert.equal(curricula.options.validationLevel, "strict");
  assert.equal(curricula.options.validationAction, "error");
  const curriculumSchema = curricula.options.validator.$jsonSchema;
  assert.ok(curriculumSchema.required.includes("requirements"));
  assert.equal(curriculumSchema.properties.requirements.maxItems, 100);
  assert.deepEqual(curriculumSchema.properties.status.enum, ["draft", "published", "retired"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_academic_program_tenant_code",
    "ix_academic_program_tenant_status_name",
    "ix_academic_program_department_status",
    "uq_academic_curriculum_program_version",
    "ix_academic_curriculum_program_status_version",
    "uq_academic_curriculum_one_published_per_program"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
  assert.equal(database.calls.indexes[5].options.unique, true);
  assert.deepEqual(database.calls.indexes[5].options.partialFilterExpression, { status: "published" });
});

test("program and curriculum migration is safe to rerun", async () => {
  const database = fakeDatabase(true);
  await academicProgramsAndCurriculaMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 6);
});
