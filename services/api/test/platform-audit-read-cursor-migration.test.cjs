const test = require("node:test");
const assert = require("node:assert/strict");
const { platformAuditReadCursorIndexMigration } = require("../dist/database/migrations/0033-platform-audit-read-cursor-index");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("platform audit cursor index migration is registered after grant inventory migration", () => {
  const grant = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0032");
  const cursor = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0033");
  assert.equal(platformAuditReadCursorIndexMigration.version, "0033");
  assert.equal(cursor, grant + 1);
});

test("cursor migration creates a stable descending occurredAt and _id index", async () => {
  const indexes = [];
  const database = { collection: name => ({
    createIndex: async (keys, options) => indexes.push({ name, keys, options })
  }) };
  await platformAuditReadCursorIndexMigration.up(database);
  assert.deepEqual(indexes, [{
    name: "platform_audit_events",
    keys: { occurredAt: -1, _id: -1 },
    options: { name: "ix_platform_audit_event_cursor" }
  }]);
});
