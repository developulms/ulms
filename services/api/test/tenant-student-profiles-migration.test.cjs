const test = require("node:test");
const assert = require("node:assert/strict");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");
const { tenantStudentProfilesMigration } = require("../dist/database/migrations/0055-tenant-student-profiles");

const strictOutbox = {
  options: {
    validator: { $jsonSchema: { bsonType: "object" } },
    validationLevel: "strict",
    validationAction: "error"
  }
};

test("registers migration 0055 before the following tenant announcements migration", () => {
  const versions = ULMS_MIGRATIONS.map(item => item.version);
  const profileIndex = versions.indexOf("0055");
  assert.ok(profileIndex >= 0);
  assert.equal(ULMS_MIGRATIONS[profileIndex], tenantStudentProfilesMigration);
  assert.equal(versions[profileIndex + 1], "0056");
});

test("creates strict tenant-scoped profile schema and required indexes", async () => {
  let created;
  const indexes = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => name === "outbox_events" ? strictOutbox : null }),
    createCollection: async (name, options) => { created = { name, options }; },
    collection: () => ({ createIndex: async (keys, options) => indexes.push({ keys, options }) })
  };
  await tenantStudentProfilesMigration.up(db);
  assert.equal(created.name, "tenant_student_profiles");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.equal(created.options.validator.$jsonSchema.additionalProperties, false);
  assert.ok(created.options.validator.$jsonSchema.required.includes("tenantId"));
  assert.ok(created.options.validator.$jsonSchema.required.includes("studentId"));
  assert.ok(created.options.validator.$jsonSchema.required.includes("lastCommandHash"));
  const datePattern = new RegExp(created.options.validator.$jsonSchema.properties.dateOfBirth.pattern);
  assert.match("1815-12-10", datePattern);
  assert.doesNotMatch("1815/12/10", datePattern);
  assert.deepEqual(indexes.map(item => item.options.name), [
    "uq_tenant_student_profile",
    "uq_tenant_student_profile_request",
    "ix_tenant_student_profile_status"
  ]);
  assert.equal(indexes[0].options.unique, true);
  assert.equal(indexes[1].options.unique, true);
});

test("requires strict transactional outbox foundation before creating profiles", async () => {
  let created = false;
  const db = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async () => { created = true; }
  };
  await assert.rejects(tenantStudentProfilesMigration.up(db), /strict transactional outbox migration first/i);
  assert.equal(created, false);
});

test("fails closed on profile schema drift without changing indexes", async () => {
  let indexAttempted = false;
  const existingProfiles = {
    options: { validator: {}, validationLevel: "strict", validationAction: "error" }
  };
  const db = {
    listCollections: ({ name }) => ({
      next: async () => name === "outbox_events" ? strictOutbox : existingProfiles
    }),
    createCollection: async () => assert.fail("existing profile collection must not be recreated"),
    collection: () => ({
      createIndex: async () => { indexAttempted = true; }
    })
  };
  await assert.rejects(tenantStudentProfilesMigration.up(db), /schema drift/i);
  assert.equal(indexAttempted, false);
});
