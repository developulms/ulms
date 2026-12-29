const test = require("node:test");
const assert = require("node:assert/strict");
const { academicGradebookScoreHistoryMigration } = require("../dist/database/migrations/0060-gradebook-score-history");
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

test("score history migration is registered after the current migration sequence", () => {
  const index = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0060");
  assert.ok(index >= 0);
  assert.equal(ULMS_MIGRATIONS[index].checksum, academicGradebookScoreHistoryMigration.checksum);
  assert.equal(ULMS_MIGRATIONS[index - 1].version, "0059");
});

test("creates strict tenant-owned append-only score history with revision uniqueness", async () => {
  const database = fakeDatabase();
  await academicGradebookScoreHistoryMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_grade_assessment_score_history");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  for (const field of ["tenantId", "courseOfferingId", "assessmentId", "enrollmentId", "scoreEntryId", "revision", "previousScore", "score", "actorSubjectId", "occurredAt"]) {
    assert.ok(schema.required.includes(field));
  }
  assert.equal(schema.additionalProperties, false, "unknown fields must be rejected");
  assert.equal(schema.properties.previousScore.bsonType.includes("null"), true);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_grade_score_history_tenant_assessment_enrollment_revision",
    "ix_grade_score_history_tenant_offering_assessment_enrollment_time"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("reapplies score history indexes without recreating an existing collection", async () => {
  const database = fakeDatabase(true);
  await academicGradebookScoreHistoryMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 2);
});
