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
  const calls = { created: [], commands: [], indexes: [] };
  const database = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    command: async command => { calls.commands.push(command); },
    collection: name => ({
      listIndexes: () => ({ toArray: async () => [] }),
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

test("migration upgrades an existing collection validator in place without dropping data", async () => {
  const calls = { created: 0, commands: [], indexes: [] };
  const database = {
    listCollections: () => ({ next: async () => ({ name: "tenant_student_identity_links" }) }),
    createCollection: async () => { calls.created += 1; },
    command: async command => { calls.commands.push(command); },
    collection: () => ({
      listIndexes: () => ({ toArray: async () => [] }),
      createIndex: async (keys, options) => { calls.indexes.push({ keys, options }); }
    })
  };

  await studentIdentityLinksMigration.up(database);

  assert.equal(calls.created, 0);
  assert.equal(calls.commands.length, 1);
  assert.equal(calls.commands[0].collMod, "tenant_student_identity_links");
  assert.equal(calls.commands[0].validationLevel, "strict");
  assert.equal(calls.commands[0].validationAction, "error");
  assert.deepEqual(calls.commands[0].validator.$jsonSchema.required, [
    "tenantId", "subjectId", "studentResourceId", "status", "linkedAt", "linkedBy"
  ]);
  assert.equal(calls.indexes.length, 3);
});

test("migration preserves an equivalent existing index regardless of its historical name", async () => {
  const calls = [];
  const existing = [
    { name: "uq_tenant_student_identity_subject_active", key: { tenantId: 1, subjectId: 1, status: 1 }, unique: true, partialFilterExpression: { status: "ACTIVE" } },
    { name: "uq_tenant_student_identity_student_active", key: { tenantId: 1, studentResourceId: 1, status: 1 }, unique: true, partialFilterExpression: { status: "ACTIVE" } },
    { name: "ix_tenant_student_identity_subject_history", key: { tenantId: 1, subjectId: 1, linkedAt: -1 } }
  ];
  const database = {
    listCollections: () => ({ next: async () => ({ name: "tenant_student_identity_links" }) }),
    command: async () => undefined,
    collection: () => ({
      listIndexes: () => ({ toArray: async () => existing }),
      createIndex: async (keys, options) => { calls.push({ keys, options }); }
    })
  };

  await studentIdentityLinksMigration.up(database);
  assert.equal(calls.length, 0);
});

test("migration fails closed when an existing index has incompatible uniqueness or partial scope", async () => {
  const database = {
    listCollections: () => ({ next: async () => ({ name: "tenant_student_identity_links" }) }),
    command: async () => undefined,
    collection: () => ({
      listIndexes: () => ({ toArray: async () => [
        { name: "unsafe_existing_index", key: { tenantId: 1, subjectId: 1, status: 1 }, unique: false, partialFilterExpression: { status: "ACTIVE" } }
      ] }),
      createIndex: async () => { assert.fail("Conflicting index must not be silently accepted."); }
    })
  };

  await assert.rejects(studentIdentityLinksMigration.up(database), /conflicts with existing index/);
});
