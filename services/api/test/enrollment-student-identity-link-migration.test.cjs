const test = require("node:test");
const assert = require("node:assert/strict");
const { enrollmentStudentIdentityLinkMigration } = require("../dist/database/migrations/0021-enrollment-student-identity-link");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("enrollment identity-link migration is ordered after the institutional resource registry", () => {

  const registryIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0020");
  const identityIndex = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0021");
  assert.ok(registryIndex >= 0);
  assert.equal(identityIndex, registryIndex + 1);
  assert.equal(ULMS_MIGRATIONS[identityIndex].checksum, enrollmentStudentIdentityLinkMigration.checksum);
});

test("migration adds an optional strict student-resource link and a tenant-scoped lookup index", async () => {
  const calls = { commands: [], indexes: [] };
  const database = {
    command: async command => { calls.commands.push(command); },
    collection: () => ({ createIndex: async (keys, options) => { calls.indexes.push({ keys, options }); } })
  };
  await enrollmentStudentIdentityLinkMigration.up(database);
  const command = calls.commands[0];
  assert.equal(command.collMod, "tenant_resource_registry");
  assert.equal(command.validationLevel, "strict");
  assert.equal(command.validationAction, "error");
  const schema = command.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.equal(schema.properties.studentResourceId.bsonType, "string");
  assert.equal(schema.required.includes("studentResourceId"), false);
  assert.deepEqual(calls.indexes[0].keys, { tenantId: 1, resourceType: 1, studentResourceId: 1, status: 1 });
  assert.equal(calls.indexes[0].options.name, "ix_tenant_enrollment_student_identity");
  assert.deepEqual(calls.indexes[0].options.partialFilterExpression, { resourceType: "enrollment" });
});
