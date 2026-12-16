const test = require("node:test");
const assert = require("node:assert/strict");
const { studentIdentityLinksMigration } = require("../dist/database/migrations/0037-tenant-student-identity-links");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("student identity-link storage migration follows the existing identity-link consumer prerequisites", () => {
  const registryIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0037");
  const previousIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0036");
  assert.ok(previousIndex >= 0);
  assert.equal(registryIndex, previousIndex + 1);
  assert.equal(ULMS_MIGRATIONS[registryIndex].checksum, studentIdentityLinksMigration.checksum);
});

test("migration creates a strict tenant-owned identity-link collection and unique active-link indexes", async () => {
  const calls = { created: [], indexes: [] };
  const database = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    collection: name => ({
      createIndex: async (keys, options) => { calls.indexes.push({ name, keys, options }); }
    })
  };

  await studentIdentityLinksMigration.up(database);

  assert.equal(calls.created.length, 1);
  assert.equal(calls.created[0].name, "tenant_student_identity_links");
  assert.equal(calls.created[0].options.validationLevel, "strict");
  assert.equal(calls.created[0].options.validationAction, "error");
  const schema = calls.created[0].options.validator.$jsonSchema;
  assert.deepEqual(schema.required, ["tenantId", "subjectId", "studentResourceId", "status", "linkedAt", "linkedBy"]);
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(schema.properties.status.enum, ["ACTIVE", "REVOKED"]);
  assert.equal(schema.properties.linkedAt.bsonType, "date");
  assert.deepEqual(calls.indexes.map(index => index.options.name), [
    "uq_tenant_student_identity_active_subject",
    "uq_tenant_student_identity_active_student",
    "ix_tenant_student_identity_subject_history"
  ]);
  assert.equal(calls.indexes[0].options.unique, true);
  assert.deepEqual(calls.indexes[0].options.partialFilterExpression, { status: "ACTIVE" });
  assert.equal(calls.indexes[1].options.unique, true);
  assert.deepEqual(calls.indexes[1].options.partialFilterExpression, { status: "ACTIVE" });
});

test("migration refuses to silently accept a pre-existing identity-link collection with a different validator", async () => {
  const database = {
    listCollections: () => ({ next: async () => ({ options: { validator: { $jsonSchema: {} }, validationLevel: "strict", validationAction: "error" } }) }),
    createCollection: async () => { assert.fail("Existing collections must not be recreated."); },
    collection: () => ({ createIndex: async () => { assert.fail("Indexes must not be added to an unverified schema."); } })
  };

  await assert.rejects(studentIdentityLinksMigration.up(database), /requires the exact strict validator/);
});
