const test = require("node:test");
const assert = require("node:assert/strict");
const { academicCalendarRevisionsMigration } = require("../dist/database/migrations/0009-academic-calendar-revisions");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");
function fakeDatabase(exists = false) {
  const calls = { created: [], commands: [], indexes: [] };
  return { calls, listCollections: () => ({ hasNext: async () => exists }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    command: async (command) => { calls.commands.push(command); },
    collection: () => ({ createIndex: async (keys, options) => { calls.indexes.push({ keys, options }); } }) };
}
test("calendar revision migration retains its immutable version and remains registered", () => {
  assert.equal(academicCalendarRevisionsMigration.version, "0009");
  assert.equal(ULMS_MIGRATIONS.find((migration) => migration.version === "0009").version, "0009");
  assert.equal(ULMS_MIGRATIONS.find((migration) => migration.version === "0009").checksum, academicCalendarRevisionsMigration.checksum);
});
test("migration creates strict tenant-owned snapshots and version/history indexes", async () => {
  const database = fakeDatabase();
  await academicCalendarRevisionsMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_calendar_revisions");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  assert.ok(created.options.validator.$jsonSchema.required.includes("tenantId"));
  assert.deepEqual(created.options.validator.$jsonSchema.properties.action.enum,
    ["created", "metadata-updated", "terms-updated", "published", "term-activated", "term-completed", "archived", "reopened"]);
  assert.deepEqual(database.calls.indexes.map(x => x.options.name),
    ["uq_academic_calendar_revision_version", "ix_academic_calendar_revision_history"]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});
test("migration upgrades an existing collection validator without recreating it", async () => {
  const database = fakeDatabase(true);
  await academicCalendarRevisionsMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.commands[0].collMod, "academic_calendar_revisions");
});
