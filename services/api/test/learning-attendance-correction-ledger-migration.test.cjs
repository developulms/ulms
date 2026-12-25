const test = require("node:test");
const assert = require("node:assert/strict");
const { learningAttendanceCorrectionLedgerMigration } = require("../dist/database/migrations/0060-learning-attendance-correction-ledger");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("migration 0060 follows attendance migration and is registered", () => {
  const attendance = ULMS_MIGRATIONS.findIndex(item => item.version === "0059");
  const ledger = ULMS_MIGRATIONS.findIndex(item => item.version === "0060");
  assert.ok(attendance >= 0);
  assert.equal(ledger, attendance + 1);
  assert.equal(ULMS_MIGRATIONS[ledger].checksum, learningAttendanceCorrectionLedgerMigration.checksum);
});

test("migration creates a strict append-only correction collection with revision uniqueness", async () => {
  const collections = new Map([["learning_attendance_records", { options: {} }]]);
  const created = [];
  const indexes = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async (name, options) => { created.push({ name, options }); collections.set(name, { options }); },
    collection: name => ({ createIndex: async (keys, options) => indexes.push({ name, keys, options }) })
  };
  await learningAttendanceCorrectionLedgerMigration.up(db);
  assert.deepEqual(created.map(item => item.name), ["learning_attendance_corrections"]);
  assert.equal(created[0].options.validationLevel, "strict");
  assert.equal(created[0].options.validationAction, "error");
  assert.equal(created[0].options.validator.$jsonSchema.additionalProperties, false);
  assert.ok(indexes.some(item => item.options.name === "uq_attendance_correction_record_revision" && item.options.unique));
});

test("migration fails closed when attendance records do not exist", async () => {
  let created = false;
  const db = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async () => { created = true; }
  };
  await assert.rejects(learningAttendanceCorrectionLedgerMigration.up(db), /requires the learning attendance records collection/i);
  assert.equal(created, false);
});

test("migration refuses an existing correction collection with a weakened validator", async () => {
  const names = ["learning_attendance_records", "learning_attendance_corrections"];
  const collections = new Map(names.map(name => [name, { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } }]));
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async () => assert.fail("existing collections must not be recreated"),
    collection: () => ({ createIndex: async () => assert.fail("indexes must not be changed after validator drift") })
  };
  await assert.rejects(learningAttendanceCorrectionLedgerMigration.up(db), /exact strict validator/i);
});
