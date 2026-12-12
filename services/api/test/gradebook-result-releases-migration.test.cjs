const test = require("node:test");
const assert = require("node:assert/strict");
const { academicGradebookResultReleasesMigration } = require("../dist/database/migrations/0026-gradebook-result-releases");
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

test("student result release migration follows immutable result snapshots", () => {
  const snapshotIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0025");
  const releaseIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0026");
  assert.ok(snapshotIndex >= 0);
  assert.equal(releaseIndex, snapshotIndex + 1);
  assert.equal(ULMS_MIGRATIONS[releaseIndex].checksum, academicGradebookResultReleasesMigration.checksum);
});

test("student result release migration creates strict tenant-scoped release records and indexes", async () => {
  const database = fakeDatabase();
  await academicGradebookResultReleasesMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_gradebook_result_releases");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.ok(schema.required.includes("studentResourceId"));
  assert.ok(schema.required.includes("snapshotId"));
  assert.deepEqual(schema.properties.status.enum, ["released", "superseded", "revoked"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_gradebook_result_release_event_student",
    "ix_gradebook_student_released_result_history",
    "uq_gradebook_result_release_student_version"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
  assert.equal(database.calls.indexes[2].options.unique, true);
});

test("student result release migration upgrades indexes without recreating the collection", async () => {
  const database = fakeDatabase(true);
  await academicGradebookResultReleasesMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 3);
});
