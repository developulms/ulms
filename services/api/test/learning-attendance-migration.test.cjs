const test = require("node:test");
const assert = require("node:assert/strict");
const { learningAttendanceMigration } = require("../dist/database/migrations/0059-learning-attendance");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("migration 0059 follows platform configuration registry migration", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0058");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0059");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, learningAttendanceMigration.checksum);
});

test("migration creates strict tenant-scoped session and record collections", async () => {
  const names = ["outbox_events", "academic_calendars", "academic_course_offerings", "tenant_resource_registry"];
  const collections = new Map(names.map(name => [name, { options: { validator: { $jsonSchema: {} }, validationLevel: "strict", validationAction: "error" } }]));
  const created = [];
  const indexes = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async (name, options) => { created.push({ name, options }); collections.set(name, { options }); },
    collection: name => ({ createIndex: async (keys, options) => indexes.push({ name, keys, options }) })
  };
  await learningAttendanceMigration.up(db);
  assert.deepEqual(created.map(item => item.name), ["learning_attendance_sessions", "learning_attendance_records"]);
  for (const item of created) {
    assert.equal(item.options.validationLevel, "strict");
    assert.equal(item.options.validationAction, "error");
    assert.equal(item.options.validator.$jsonSchema.additionalProperties, false);
  }
  assert.ok(indexes.some(item => item.options.name === "uq_attendance_record_session_enrollment" && item.options.unique));
});

test("migration fails closed when required academic or outbox foundations are absent", async () => {
  let created = false;
  const db = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async () => { created = true; }
  };
  await assert.rejects(learningAttendanceMigration.up(db), /requires outbox, academic calendar, course offering and tenant resource foundations/i);
  assert.equal(created, false);
});

test("migration refuses an existing collection with a weakened validator", async () => {
  const names = ["outbox_events", "academic_calendars", "academic_course_offerings", "tenant_resource_registry", "learning_attendance_sessions"];
  const collections = new Map(names.map(name => [name, { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } }]));
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async () => assert.fail("existing collections must not be recreated"),
    collection: () => ({ createIndex: async () => assert.fail("indexes must not be changed after validator drift") })
  };
  await assert.rejects(learningAttendanceMigration.up(db), /exact strict validator/i);
});
