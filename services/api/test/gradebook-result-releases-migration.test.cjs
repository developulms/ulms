const test = require("node:test");
const assert = require("node:assert/strict");
const { academicGradebookResultReleasesMigration } = require("../dist/database/migrations/0026-gradebook-result-releases");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase() {
  const calls = { created: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ next: async () => null }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    collection: name => ({
      createIndex: async (keys, options) => { calls.indexes.push({ collection: name, keys, options }); }
    })
  };
}

test("append-only release ledger and explicit student identity links follow result snapshots", () => {
  const snapshotIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0025");
  const releaseIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0026");
  assert.ok(snapshotIndex >= 0);
  assert.equal(releaseIndex, snapshotIndex + 1);
  assert.equal(ULMS_MIGRATIONS[releaseIndex].checksum, academicGradebookResultReleasesMigration.checksum);
});

test("migration creates strict append-only release events, current state and identity links", async () => {
  const database = fakeDatabase();
  await academicGradebookResultReleasesMigration.up(database);
  assert.deepEqual(database.calls.created.map(item => item.name), [
    "tenant_course_result_release_events",
    "tenant_course_result_release_state",
    "tenant_student_identity_links"
  ]);
  for (const collection of database.calls.created) {
    assert.equal(collection.options.validationLevel, "strict");
    assert.equal(collection.options.validationAction, "error");
    assert.ok(collection.options.validator);
  }
  const eventSchema = database.calls.created[0].options.validator.$jsonSchema;
  assert.ok(eventSchema.required.includes("idempotencyKey"));
  assert.ok(eventSchema.required.includes("integrityHash"));
  assert.deepEqual(eventSchema.properties.eventType.enum, ["RELEASE", "SUPERSEDE", "REVOKE"]);
  const stateSchema = database.calls.created[1].options.validator.$jsonSchema;
  assert.deepEqual(stateSchema.properties.status.enum, ["RELEASED", "REVOKED"]);
  const identitySchema = database.calls.created[2].options.validator.$and[0].$jsonSchema;
  assert.ok(identitySchema.required.includes("subjectId"));
  assert.ok(identitySchema.required.includes("studentResourceId"));
  assert.deepEqual(identitySchema.properties.status.enum, ["ACTIVE", "REVOKED"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_course_result_release_event_id",
    "uq_course_result_release_idempotency",
    "ix_course_result_release_history",
    "uq_course_result_release_state_offering",
    "uq_tenant_student_identity_subject_active",
    "uq_tenant_student_identity_student_active",
    "ix_tenant_student_identity_history"
  ]);
  assert.equal(database.calls.indexes[1].options.unique, true);
  assert.deepEqual(database.calls.indexes[4].options.partialFilterExpression, { status: "ACTIVE" });
  assert.deepEqual(database.calls.indexes[5].options.partialFilterExpression, { status: "ACTIVE" });
});
