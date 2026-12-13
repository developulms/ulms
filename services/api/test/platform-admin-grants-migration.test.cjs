const test = require("node:test");
const assert = require("node:assert/strict");
const { platformAdminGrantInventoryMigration } = require("../dist/database/migrations/0032-platform-admin-grants-and-audit");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

function fakeDatabase() {
  const calls = { created: [], indexes: [], commands: [] };
  return {
    calls,
    listCollections: filter => ({ next: async () => null }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    command: async command => { calls.commands.push(command); },
    collection: name => ({
      createIndex: async (keys, options) => { calls.indexes.push({ collection: name, keys, options }); }
    })
  };
}

test("platform grant and audit schema migration is registered after migration 0031", () => {
  const previous = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0031");
  const current = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0032");
  assert.equal(platformAdminGrantInventoryMigration.version, "0032");
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, platformAdminGrantInventoryMigration.checksum);
});

test("migration creates strict grant and platform audit collections with bounded indexes", async () => {
  const database = fakeDatabase();
  await platformAdminGrantInventoryMigration.up(database);
  assert.deepEqual(database.calls.created.map(entry => entry.name), [
    "platform_admin_grants",
    "platform_audit_events"
  ]);
  for (const entry of database.calls.created) {
    assert.equal(entry.options.validationLevel, "strict");
    assert.equal(entry.options.validationAction, "error");
  }
  const grantSchema = database.calls.created[0].options.validator.$jsonSchema;
  assert.ok(grantSchema.required.includes("actorId"));
  assert.ok(grantSchema.required.includes("permission"));
  assert.ok(grantSchema.required.includes("validUntil"));
  const auditSchema = database.calls.created[1].options.validator.$jsonSchema;
  assert.ok(auditSchema.required.includes("_id"));
  assert.ok(auditSchema.required.includes("actorType"));
  assert.ok(auditSchema.required.includes("resourceType"));
  assert.ok(auditSchema.required.includes("correlationId"));
  assert.equal(auditSchema.properties.eventId.pattern, "^[0-9a-fA-F-]{36}$");
  assert.equal(auditSchema.properties.integrityHash.pattern, "^[a-f0-9]{64}$");
  assert.deepEqual(database.calls.indexes.map(entry => entry.options.name), [
    "platform_admin_one_active_grant_per_permission",
    "platform_admin_grant_lookup",
    "uq_platform_audit_event_id",
    "ix_platform_audit_event_timeline"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
  assert.equal(database.calls.indexes[2].options.unique, true);
});
