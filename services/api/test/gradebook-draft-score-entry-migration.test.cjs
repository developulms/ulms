const test = require("node:test");
const assert = require("node:assert/strict");
const { academicGradebookDraftScoreEntriesMigration } = require("../dist/database/migrations/0022-gradebook-draft-score-entries");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase(exists = false) {
  const calls = { commands: [], created: [], indexes: [] };
  return {
    calls,
    command: async command => { calls.commands.push(command); },
    listCollections: () => ({ hasNext: async () => exists }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    collection: () => ({ createIndex: async (keys, options) => { calls.indexes.push({ keys, options }); } })
  };
}

test("draft score entry migration follows enrollment identity and resource registry migrations", () => {

  const identityIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0021");
  const scoreIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0022");
  assert.ok(identityIndex >= 0);
  assert.equal(scoreIndex, identityIndex + 1);
  assert.equal(ULMS_MIGRATIONS[scoreIndex].checksum, academicGradebookDraftScoreEntriesMigration.checksum);
});

test("migration adds the assessment score-write serialization field and strict tenant score entry collection", async () => {
  const database = fakeDatabase();
  await academicGradebookDraftScoreEntriesMigration.up(database);
  const assessmentCommand = database.calls.commands[0];
  assert.equal(assessmentCommand.collMod, "academic_grade_assessments");
  assert.equal(assessmentCommand.validationLevel, "strict");
  assert.equal(assessmentCommand.validator.$jsonSchema.properties.scoreWriteGuardRevision.bsonType[0], "int");
  assert.ok(assessmentCommand.validator.$jsonSchema.required.includes("tenantId"));
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_grade_assessment_entries");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  for (const field of ["tenantId", "courseOfferingId", "assessmentId", "enrollmentId", "score", "revision"]) {
    assert.ok(schema.required.includes(field));
  }
  assert.deepEqual(schema.properties.status.enum, ["draft"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_grade_entry_tenant_assessment_enrollment",
    "ix_grade_entry_tenant_offering_assessment_enrollment"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("migration safely reapplies validator and indexes when the entry collection already exists", async () => {
  const database = fakeDatabase(true);
  await academicGradebookDraftScoreEntriesMigration.up(database);
  assert.equal(database.calls.commands.length, 1);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 2);
});
