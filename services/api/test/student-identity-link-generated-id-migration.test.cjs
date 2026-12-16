const test = require("node:test");
const assert = require("node:assert/strict");
const { studentIdentityLinkGeneratedIdMigration } = require("../dist/database/migrations/0038-student-identity-link-generated-id");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("migration 0038 follows the identity-link collection migration", () => {
  const identityIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0037");
  const generatedIdIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0038");
  assert.ok(identityIndex >= 0);
  assert.equal(generatedIdIndex, identityIndex + 1);
  assert.equal(ULMS_MIGRATIONS[generatedIdIndex].checksum, studentIdentityLinkGeneratedIdMigration.checksum);
});

test("migration permits MongoDB-generated ObjectId values under the strict identity-link validator", async () => {
  const calls = [];
  const database = {
    listCollections: () => ({ next: async () => ({ name: "tenant_student_identity_links" }) }),
    command: async command => { calls.push(command); }
  };
  await studentIdentityLinkGeneratedIdMigration.up(database);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].collMod, "tenant_student_identity_links");
  assert.equal(calls[0].validationLevel, "strict");
  assert.equal(calls[0].validationAction, "error");
  assert.equal(calls[0].validator.$jsonSchema.additionalProperties, false);
  assert.deepEqual(calls[0].validator.$jsonSchema.properties._id.bsonType, ["objectId", "string"]);
  assert.deepEqual(calls[0].validator.$jsonSchema.required, [
    "tenantId", "subjectId", "studentResourceId", "status", "linkedAt", "linkedBy"
  ]);
});

test("migration fails closed when the prerequisite identity-link collection is absent", async () => {
  const database = {
    listCollections: () => ({ next: async () => null }),
    command: async () => assert.fail("collMod must not run without the collection")
  };
  await assert.rejects(studentIdentityLinkGeneratedIdMigration.up(database), /must exist before migration 0038/);
});
