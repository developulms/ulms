const test = require("node:test");
const assert = require("node:assert/strict");
const {
  PREVIOUS_INSTITUTIONAL_RESOURCE_VALIDATOR,
  STUDENT_IDENTITY_RESOURCE_VALIDATOR,
  studentIdentityProjectionMigration
} = require("../dist/database/migrations/0021-student-identity-projection");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase({ validator = PREVIOUS_INSTITUTIONAL_RESOURCE_VALIDATOR, exists = true, validationLevel = "strict", validationAction = "error" } = {}) {
  const calls = { commands: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ next: async () => exists ? { options: { validator, validationLevel, validationAction } } : null }),
    command: async command => { calls.commands.push(command); },
    collection: () => ({ createIndex: async (keys, options) => { calls.indexes.push({ keys, options }); } })
  };
}

test("student identity projection migration follows the exact registry schema extension", () => {
  assert.equal(ULMS_MIGRATIONS.at(-1).version, "0021");
  assert.equal(ULMS_MIGRATIONS.at(-1).checksum, studentIdentityProjectionMigration.checksum);
  assert.equal(ULMS_MIGRATIONS.at(-2).version, "0020");
});

test("student identity projection extends the exact strict registry validator and adds tenant-unique student numbers", async () => {
  const database = fakeDatabase();
  await studentIdentityProjectionMigration.up(database);
  assert.equal(database.calls.commands.length, 1);
  assert.equal(database.calls.commands[0].collMod, "tenant_resource_registry");
  assert.equal(database.calls.commands[0].validationLevel, "strict");
  assert.equal(database.calls.commands[0].validationAction, "error");
  const schema = database.calls.commands[0].validator.$jsonSchema;
  assert.ok(schema.properties.studentResourceId);
  assert.ok(schema.properties.studentNumber);
  assert.deepEqual(database.calls.indexes[0].keys, { tenantId: 1, studentNumber: 1 });
  assert.equal(database.calls.indexes[0].options.unique, true);
  assert.deepEqual(database.calls.indexes[0].options.partialFilterExpression, {
    resourceType: "student", studentNumber: { $type: "string" }
  });
});

test("student identity projection migration is idempotent for its exact strict validator", async () => {
  const database = fakeDatabase({ validator: STUDENT_IDENTITY_RESOURCE_VALIDATOR });
  await studentIdentityProjectionMigration.up(database);
  assert.equal(database.calls.commands.length, 0);
  assert.equal(database.calls.indexes.length, 1);
});

test("student identity projection refuses unknown or weakened validators", async () => {
  for (const options of [
    { validator: { $jsonSchema: { bsonType: "object" } } },
    { validator: PREVIOUS_INSTITUTIONAL_RESOURCE_VALIDATOR, validationLevel: "moderate" },
    { validator: PREVIOUS_INSTITUTIONAL_RESOURCE_VALIDATOR, validationAction: "warn" }
  ]) {
    const database = fakeDatabase(options);
    await assert.rejects(studentIdentityProjectionMigration.up(database), /exact previous strict resource registry validator/);
    assert.equal(database.calls.commands.length, 0);
  }
});

test("student identity projection requires the registry collection", async () => {
  const database = fakeDatabase({ exists: false });
  await assert.rejects(studentIdentityProjectionMigration.up(database), /requires the institutional resource registry/);
  assert.equal(database.calls.commands.length, 0);
});
