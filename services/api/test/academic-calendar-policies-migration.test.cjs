const test = require("node:test");
const assert = require("node:assert/strict");
const { academicCalendarPoliciesMigration } = require("../dist/database/migrations/0010-academic-calendar-policies");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase(exists = false) {
  const calls = { created: [], commands: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ hasNext: async () => exists }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    command: async (command) => { calls.commands.push(command); },
    collection: () => ({ createIndex: async (keys, options) => { calls.indexes.push({ keys, options }); } })
  };
}

test("institutional calendar policy migration is registered as the latest forward migration", () => {
  assert.equal(academicCalendarPoliciesMigration.version, "0010");
  assert.equal(ULMS_MIGRATIONS.at(-1).version, "0010");
  assert.equal(ULMS_MIGRATIONS.at(-1).checksum, academicCalendarPoliciesMigration.checksum);
});

test("migration creates a strict tenant-scoped effective-dated policy collection", async () => {
  const database = fakeDatabase();
  await academicCalendarPoliciesMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_calendar_policies");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.ok(schema.required.includes("effectiveFrom"));
  assert.ok(schema.required.includes("effectiveTo"));
  assert.deepEqual(schema.properties.status.enum, ["draft", "published", "retired"]);
  assert.deepEqual(database.calls.indexes.map((entry) => entry.options.name), [
    "uq_academic_calendar_policy_tenant_code_version",
    "ix_academic_calendar_policy_effectivity"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("migration upgrades the existing collection validator without recreating it", async () => {
  const database = fakeDatabase(true);
  await academicCalendarPoliciesMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.commands[0].collMod, "academic_calendar_policies");
});
