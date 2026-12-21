const test = require("node:test");
const assert = require("node:assert/strict");
const { academicTimetablesMigration } = require("../dist/database/migrations/0052-academic-timetables");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("migration 0052 is registered after tenant notifications migration", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0051");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0052");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, academicTimetablesMigration.checksum);
});

test("migration creates a strict tenant timetable validator and list index", async () => {
  const collections = new Map([["academic_calendars", { options: {} }]]);
  let created;
  const indexes = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async (name, options) => { created = { name, options }; collections.set(name, { options }); },
    collection: () => ({ createIndex: async (keys, options) => indexes.push({ keys, options }) })
  };
  await academicTimetablesMigration.up(db);
  assert.equal(created.name, "academic_timetables");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.equal(created.options.validator.$jsonSchema.additionalProperties, false);
  assert.deepEqual(created.options.validator.$jsonSchema.required, [
    "_id", "tenantId", "calendarId", "termCode", "timezone", "status", "slots",
    "createdBy", "updatedBy", "createdAt", "updatedAt"
  ]);
  assert.equal(created.options.validator.$jsonSchema.properties.slots.maxItems, 2000);
  assert.equal(indexes.length, 1);
  assert.equal(indexes[0].options.name, "ix_academic_timetable_tenant_updated");
});

test("migration requires academic calendar storage before timetable storage", async () => {
  let created = false;
  const db = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async () => { created = true; }
  };
  await assert.rejects(academicTimetablesMigration.up(db), /academic calendar storage first/i);
  assert.equal(created, false);
});

test("migration fails closed when an existing timetable validator has drifted", async () => {
  const db = {
    listCollections: ({ name }) => ({ next: async () => name === "academic_calendars" ? { options: {} } : {
      options: { validator: {}, validationLevel: "strict", validationAction: "error" }
    } }),
    createCollection: async () => assert.fail("existing timetable collection must not be recreated"),
    collection: () => ({ createIndex: async () => assert.fail("index must not be changed after schema drift") })
  };
  await assert.rejects(academicTimetablesMigration.up(db), /exact strict timetable validator/i);
});
