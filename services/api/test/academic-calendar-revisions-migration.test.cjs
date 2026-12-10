const test = require("node:test");
const assert = require("node:assert/strict");
const { academicCalendarRevisionsMigration } = require("../dist/database/migrations/0009-academic-calendar-revisions");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase(exists = false) {
  const calls = { created: [], commands: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ hasNext: async () => exists }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    command: async (command) => { calls.commands.push(command); },
    collection: (name) => ({
      createIndex: async (keys, options) => { calls.indexes.push({ name, keys, options }); }
    })
  };
}

test("calendar revision migration is registered as the latest forward-only migration", () => {
  assert.equal(academicCalendarRevisionsMigration.version, "0009");
  assert.equal(ULMS_MIGRATIONS.at(-1).version, "0009");
  assert.equal(ULMS_MIGRATIONS.at(-1).checksum, academicCalendarRevisionsMigration.checksum);
});

test("calendar revision migration creates a strict tenant-owned append-only snapshot collection and indexes", async () => {
  const database = fakeDatabase(false);
  await academicCalendarRevisionsMigration.up(database);

  assert.equal(database.calls.created.length, 1);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_calendar_revisions");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.ok(created.options.validator.$jsonSchema.required.includes("tenantId"));
  assert.ok(created.options.validator.$jsonSchema.required.includes("calendarUpdatedAt"));
  assert.ok(created.options.validator.$jsonSchema.required.includes("snapshot"));
  assert.ok(created.options.validator.$jsonSchema.properties.action.enum.includes("term-activated"));
  assert.ok(created.options.validator.$jsonSchema.properties.action.enum.includes("term-completed"));
  assert.ok(created.options.validator.$jsonSchema.properties.action.enum.includes("archived"));
  assert.ok(created.options.validator.$jsonSchema.properties.action.enum.includes("reopened"));
  assert.deepEqual(database.calls.indexes.map((item) => item.options.name), [
    "uq_academic_calendar_revision_version",
    "ix_academic_calendar_revision_history"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("calendar revision migration upgrades an existing collection validator without recreating it", async () => {
  const database = fakeDatabase(true);
  await academicCalendarRevisionsMigration.up(database);

  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.commands.length, 1);
  assert.equal(database.calls.commands[0].collMod, "academic_calendar_revisions");
  assert.equal(database.calls.commands[0].validationLevel, "strict");
  assert.equal(database.calls.commands[0].validationAction, "error");
  assert.equal(database.calls.indexes.length, 2);
});
