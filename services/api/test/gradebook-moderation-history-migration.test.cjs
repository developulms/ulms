const test = require("node:test");
const assert = require("node:assert/strict");
const { academicGradebookModerationHistoryMigration } = require("../dist/database/migrations/0023-gradebook-moderation-history");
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

test("immutable Gradebook moderation history migration follows draft score entry migration", () => {

  const scoreIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0022");
  const moderationIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0023");
  assert.ok(scoreIndex >= 0);
  assert.equal(moderationIndex, scoreIndex + 1);
  assert.equal(ULMS_MIGRATIONS[moderationIndex].checksum, academicGradebookModerationHistoryMigration.checksum);
});

test("migration creates a strict tenant-scoped immutable moderation history collection", async () => {
  const database = fakeDatabase();
  await academicGradebookModerationHistoryMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_grade_assessment_moderation_history");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  for (const field of ["tenantId", "courseOfferingId", "assessmentId", "decision", "fromStatus", "toStatus", "actorSubjectId", "submittedBy", "createdAt"]) {
    assert.ok(schema.required.includes(field));
  }
  assert.deepEqual(schema.properties.decision.enum, ["approved", "returned", "reopened"]);
  assert.deepEqual(schema.properties.toStatus.enum, ["approved", "rejected", "open"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_grade_moderation_tenant_assessment_event",
    "ix_grade_moderation_tenant_offering_assessment_history"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("moderation history migration safely reapplies indexes without recreating the collection", async () => {
  const database = fakeDatabase(true);
  await academicGradebookModerationHistoryMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 2);
});
