const test = require("node:test");
const assert = require("node:assert/strict");
const { academicCurriculaMigration } = require("../dist/database/migrations/0028-academic-curricula");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase() {
  const calls = { created: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ next: async () => null }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    collection: name => ({ createIndex: async (keys, options) => { calls.indexes.push({ collection: name, keys, options }); } })
  };
}

test("curriculum migration follows course catalogue migration", () => {
  const courseIndex = ULMS_MIGRATIONS.findIndex(item => item.version === "0027");
  const curriculumIndex = ULMS_MIGRATIONS.findIndex(item => item.version === "0028");
  assert.ok(courseIndex >= 0);
  assert.equal(curriculumIndex, courseIndex + 1);
  assert.equal(ULMS_MIGRATIONS[curriculumIndex].checksum, academicCurriculaMigration.checksum);
});

test("curriculum collection enforces strict tenant-scoped version and publication indexes", async () => {
  const db = fakeDatabase();
  await academicCurriculaMigration.up(db);
  assert.equal(db.calls.created.length, 1);
  assert.equal(db.calls.created[0].name, "academic_curricula");
  assert.equal(db.calls.created[0].options.validationLevel, "strict");
  assert.equal(db.calls.created[0].options.validationAction, "error");
  const schema = db.calls.created[0].options.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.ok(schema.required.includes("programId"));
  assert.ok(schema.required.includes("requirements"));
  assert.deepEqual(schema.properties.status.enum, ["draft", "published", "retired"]);
  assert.deepEqual(db.calls.indexes.map(index => index.options.name), [
    "uq_academic_curriculum_program_version",
    "uq_academic_curriculum_one_published_per_program",
    "ix_academic_curriculum_program_history",
    "ix_academic_curriculum_effective_lookup"
  ]);
  assert.equal(db.calls.indexes[0].options.unique, true);
  assert.equal(db.calls.indexes[1].options.unique, true);
  assert.deepEqual(db.calls.indexes[1].options.partialFilterExpression, { status: "published" });
});
