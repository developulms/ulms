const test = require("node:test");
const assert = require("node:assert/strict");
const { academicGradebookResultSnapshotsMigration } = require("../dist/database/migrations/0025-gradebook-result-snapshots");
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

test("immutable result snapshot migration follows the grading scheme registry", () => {
  const schemeIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0024");
  const snapshotIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0025");
  assert.ok(schemeIndex >= 0);
  assert.equal(snapshotIndex, schemeIndex + 1);
  assert.equal(ULMS_MIGRATIONS[snapshotIndex].checksum, academicGradebookResultSnapshotsMigration.checksum);
});

test("migration creates a strict tenant-scoped immutable snapshot schema and history indexes", async () => {
  const database = fakeDatabase();
  await academicGradebookResultSnapshotsMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_gradebook_result_snapshots");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  for (const field of ["_id", "tenantId", "snapshotId", "courseOfferingId", "assessmentIds", "assessmentCount", "gradingScheme", "items", "createdBy", "createdAt", "sourceHash"]) {
    assert.ok(schema.required.includes(field));
  }
  assert.equal(schema.additionalProperties, false);
  assert.equal(schema.properties.sourceHash.pattern, "^[a-f0-9]{64}$");
  assert.deepEqual(schema.properties.gradingScheme.bsonType, ["object", "null"]);
  assert.deepEqual(schema.properties.items.items.required, ["enrollmentId", "weightedPercentage"]);
  assert.deepEqual(database.calls.indexes.map(index => index.options.name), [
    "uq_gradebook_result_snapshot_tenant_id",
    "ix_gradebook_result_snapshot_history"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("migration reapplies snapshot indexes without recreating an existing collection", async () => {
  const database = fakeDatabase(true);
  await academicGradebookResultSnapshotsMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.indexes.length, 2);
});
